import {
    setExistingParticipants,
    participantJoined,
    participantLeft,
    setParticipantConnectionState,
    setGroupCallActive,
    setIncomingGroupCall,
    dismissIncomingGroupCall,
    setActiveGroupCalls,
    removeDiscoveredGroupCall,
    beginJoinGroupCall,
    setGroupCallPhase,
    setGroupScreenSharing,
    resetGroupCall,
} from "../store/slices/groupCallSlice";
import { getSocket } from "./socketClient";
import {
    getOrCreateGroupPeer,
    getGroupPeerManager,
    destroyGroupPeer,
} from "../webrtc/groupPeerManager";
import { GROUP_CALL_PHASES } from "../webrtc/groupCallConstants";
import { CALL_PHASES } from "../webrtc/callConstants";
import { getVideoCallStream, getAudioCallStream } from "../webrtc/media";
import {
    clearGroupCallSession,
    setGroupLocalStream,
    getGroupLocalStream,
} from "../webrtc/groupCallSession";
import { baseApi } from "../api/baseApi";

export const registerGroupCallListeners = (socket, dispatch, getState) => {
    if (!socket) return () => {};

    const attemptAutoRejoin = async () => {
        try {
            let session = null;
            try {
                session = JSON.parse(sessionStorage.getItem("activeGroupCallSession"));
            } catch (_) {}

            if (!session?.chatId) return;

            const { chatId, video, startedAt, joinedAt } = session;
            const me = getState?.()?.auth?.user?.phone_number || session.localUserId;
            if (!me) return;

            let stream = getGroupLocalStream?.();
            if (!stream) {
                try {
                    stream = video ? await getVideoCallStream() : await getAudioCallStream();
                } catch (_) {
                    stream = await getAudioCallStream();
                }

                if (stream) {
                    setGroupLocalStream(stream);
                }
            }

            dispatch(
                beginJoinGroupCall({
                    chatId,
                    localUserId: me,
                    video,
                    startedAt,
                    joinedAt,
                })
            );
            dispatch(setGroupCallPhase(GROUP_CALL_PHASES.CONNECTED));

            if (socket?.connected) {
                console.log("[GroupCall 👥] Emitting rejoin for room on refresh:", chatId);
                socket.emit("startGroupCall", {
                    chat_id: chatId,
                    call_type: video ? "VIDEO" : "AUDIO",
                });
                socket.emit("joinCall", { chat_id: chatId });
            }
        } catch (err) {
            console.error("Auto-rejoin error:", err);
            try { sessionStorage.removeItem("activeGroupCallSession"); } catch (_) {}
        }
    };

    if (socket?.connected) {
        attemptAutoRejoin();
    }
    socket.on("connect", attemptAutoRejoin);

    const handlePeerState = (userId, state) => {
        const normalized = String(state || "").toLowerCase();
        switch (normalized) {
            case "new":
                dispatch(
                    setParticipantConnectionState({
                        userId,
                        connectionState: "NEW",
                    })
                );
                break;
            case "connecting":
            case "checking":
                dispatch(
                    setParticipantConnectionState({
                        userId,
                        connectionState: "CONNECTING",
                    })
                );
                break;
            case "connected":
            case "completed":
                dispatch(
                    setParticipantConnectionState({
                        userId,
                        connectionState: "CONNECTED",
                    })
                );
                dispatch(setGroupCallActive());
                break;
            case "disconnected":
                dispatch(
                    setParticipantConnectionState({
                        userId,
                        connectionState: "DISCONNECTED",
                    })
                );
                break;
            case "failed":
                dispatch(
                    setParticipantConnectionState({
                        userId,
                        connectionState: "FAILED",
                    })
                );
                break;
            case "closed":
                break;
            default:
                break;
        }
    };

    const createPeerOptions = (chatId, targetUserId) => ({
        userId: targetUserId,
        onIceCandidate: (peerId, candidate) => {
            const currentSocket = getSocket();
            if (currentSocket?.connected) {
                currentSocket.emit("groupIceCandidate", {
                    chat_id: chatId,
                    to: peerId,
                    candidate,
                });
            }
        },
        onConnectionStateChange: (peerId, state) => {
            handlePeerState(peerId, state);
        },
    });

    const isCurrentGroupCall = (chatId) => {
        const activeChatId = getState?.()?.groupCall?.chatId;
        return activeChatId && String(activeChatId) === String(chatId);
    };

    // ========================================================
    // 0. INCOMING GROUP CALL NOTIFICATION
    // ========================================================
    const handleIncomingGroupCall = (payload) => {
        const directCallPhase = getState?.()?.call?.phase;
        const groupCallState = getState?.()?.groupCall;

        const isDirectBusy =
            directCallPhase && directCallPhase !== CALL_PHASES.IDLE;
        const isGroupBusy =
            groupCallState?.phase !== GROUP_CALL_PHASES.IDLE &&
            groupCallState?.phase !== GROUP_CALL_PHASES.ENDED &&
            groupCallState?.phase !== GROUP_CALL_PHASES.FAILED;

        if (isDirectBusy || isGroupBusy) {
            return;
        }

        dispatch(setIncomingGroupCall(payload));
    };

    const handleActiveGroupCalls = (payload) => {
        dispatch(setActiveGroupCalls(payload));
    };

    const handleGroupCallEnded = (payload) => {
        try {
            sessionStorage.removeItem("activeGroupCallSession");
        } catch (_) {}
        const incomingCall = getState?.()?.groupCall?.incomingGroupCall;
        const activeChatId = getState?.()?.groupCall?.chatId;

        if (
            incomingCall &&
            String(incomingCall.chat_id) === String(payload?.chat_id)
        ) {
            dispatch(dismissIncomingGroupCall());
        }
        dispatch(removeDiscoveredGroupCall(payload?.chat_id));

        if (!payload?.chat_id || (activeChatId && String(activeChatId) === String(payload?.chat_id))) {
            clearGroupCallSession();
            dispatch(resetGroupCall());
        }

        if (payload?.chat_id) {
            dispatch(
                baseApi.util.invalidateTags([
                    { type: "Message", id: `CHAT-${payload.chat_id}` },
                    { type: "Message", id: `LATEST-${payload.chat_id}` },
                    { type: "Chat", id: payload.chat_id },
                    { type: "Chat", id: "LIST" },
                ])
            );
        }
    };

    // ========================================================
    // 1. NEWCOMER RECEIVES EXISTING PARTICIPANTS -> OFFERS
    // ========================================================
    const handleExistingParticipants = async (payload) => {
        if (!isCurrentGroupCall(payload?.chat_id)) {
            return;
        }

        const localUserId = getState?.()?.groupCall?.localUserId;

        dispatch(setExistingParticipants(payload));
        dispatch(setGroupCallActive());

        const participants = payload.participants || [];
        for (const peerId of participants) {
            if (peerId === localUserId) continue;

            try {
                const manager = getOrCreateGroupPeer(
                    createPeerOptions(payload.chat_id, peerId)
                );
                const offer = await manager.createOffer();

                const currentSocket = getSocket();
                if (currentSocket?.connected) {
                    currentSocket.emit("groupWebrtcOffer", {
                        chat_id: payload.chat_id,
                        to: peerId,
                        offer,
                    });
                }
            } catch (err) {
                console.error("Failed to create group offer for peer:", peerId, err);
            }
        }
    };

    // ========================================================
    // 2. EXISTING PARTICIPANTS RECEIVE USER JOINED (WAIT FOR OFFER)
    // ========================================================
    const handleUserJoinedCall = (payload) => {
        if (!isCurrentGroupCall(payload?.chat_id)) {
            return;
        }

        const localUserId = getState?.()?.groupCall?.localUserId;
        if (payload.userId === localUserId) return;

        dispatch(participantJoined(payload));
    };

    // ========================================================
    // 3. INCOMING WEBRTC OFFER -> ANSWER
    // ========================================================
    const handleGroupWebrtcOffer = async (payload) => {
        const fromUserId = payload?.from;

        if (
            !isCurrentGroupCall(payload?.chat_id) ||
            !fromUserId ||
            !payload.offer
        ) {
            return;
        }

        dispatch(
            participantJoined({
                chatId: payload.chat_id,
                userId: fromUserId,
            })
        );

        try {
            const manager = getOrCreateGroupPeer(
                createPeerOptions(payload.chat_id, fromUserId)
            );
            const answer = await manager.handleOffer(payload.offer);

            const currentSocket = getSocket();
            if (currentSocket?.connected) {
                currentSocket.emit("groupWebrtcAnswer", {
                    chat_id: payload.chat_id,
                    to: fromUserId,
                    answer,
                });
            }
        } catch (err) {
            console.error("Failed to handle group offer from:", fromUserId, err);
        }
    };

    // ========================================================
    // 4. INCOMING WEBRTC ANSWER
    // ========================================================
    const handleGroupWebrtcAnswer = async (payload) => {
        const fromUserId = payload?.from;

        if (
            !isCurrentGroupCall(payload?.chat_id) ||
            !fromUserId ||
            !payload.answer
        ) {
            return;
        }

        const manager = getGroupPeerManager(fromUserId);
        if (!manager) return;

        try {
            await manager.handleAnswer(payload.answer);
        } catch (err) {
            console.error("Failed to handle group answer from:", fromUserId, err);
        }
    };

    // ========================================================
    // 5. INCOMING ICE CANDIDATE
    // ========================================================
    const handleGroupIceCandidate = async (payload) => {
        const fromUserId = payload?.from;

        if (
            !isCurrentGroupCall(payload?.chat_id) ||
            !fromUserId ||
            !payload.candidate
        ) {
            return;
        }

        try {
            const manager = getOrCreateGroupPeer(
                createPeerOptions(payload.chat_id, fromUserId)
            );
            await manager.addIceCandidate(payload.candidate);
        } catch (err) {
            console.error("Failed to handle group ICE candidate from:", fromUserId, err);
        }
    };

    // ========================================================
    // 6. USER LEFT CALL
    // ========================================================
    const handleUserLeftCall = (payload) => {
        if (!isCurrentGroupCall(payload?.chat_id)) {
            return;
        }

        destroyGroupPeer(payload.userId);
        dispatch(participantLeft(payload));
    };

    const handleGroupScreenShareStarted = (payload) => {
        if (!isCurrentGroupCall(payload?.chat_id)) return;
        dispatch(setGroupScreenSharing({ userId: payload.userId, isScreenSharing: true }));
    };

    const handleGroupScreenShareStopped = (payload) => {
        if (!isCurrentGroupCall(payload?.chat_id)) return;
        dispatch(setGroupScreenSharing({ userId: payload.userId, isScreenSharing: false }));
    };

    socket.on("incomingGroupCall", handleIncomingGroupCall);
    socket.on("activeGroupCalls", handleActiveGroupCalls);
    socket.on("groupCallEnded", handleGroupCallEnded);
    socket.on("existingParticipants", handleExistingParticipants);
    socket.on("userJoinedCall", handleUserJoinedCall);
    socket.on("groupWebrtcOffer", handleGroupWebrtcOffer);
    socket.on("groupWebrtcAnswer", handleGroupWebrtcAnswer);
    socket.on("groupIceCandidate", handleGroupIceCandidate);
    socket.on("userLeftCall", handleUserLeftCall);
    socket.on("groupScreenShareStarted", handleGroupScreenShareStarted);
    socket.on("groupScreenShareStopped", handleGroupScreenShareStopped);

    return () => {
        socket.off("connect", attemptAutoRejoin);
        socket.off("incomingGroupCall", handleIncomingGroupCall);
        socket.off("activeGroupCalls", handleActiveGroupCalls);
        socket.off("groupCallEnded", handleGroupCallEnded);
        socket.off("existingParticipants", handleExistingParticipants);
        socket.off("userJoinedCall", handleUserJoinedCall);
        socket.off("groupWebrtcOffer", handleGroupWebrtcOffer);
        socket.off("groupWebrtcAnswer", handleGroupWebrtcAnswer);
        socket.off("groupIceCandidate", handleGroupIceCandidate);
        socket.off("userLeftCall", handleUserLeftCall);
        socket.off("groupScreenShareStarted", handleGroupScreenShareStarted);
        socket.off("groupScreenShareStopped", handleGroupScreenShareStopped);
    };
};
