import {
    setCallData,
    setIncomingCall,
    setCallPhase,
    setRemoteMicEnabled,
    setRemoteCameraEnabled,
    setRemoteScreenSharing,
    setCallError,
    resetCall,
} from "../store/slices/callSlice";
import { CALL_PHASES } from "../webrtc/callConstants";
import { getAudioCallStream, getVideoCallStream } from "../webrtc/media";
import {
    createCallPeerManager,
    getCallPeerManager,
    getCallLocalStream,
    setCallLocalStream,
    setCallRemoteStream,
    clearCallSession,
    addEarlyIceCandidate,
} from "../webrtc/callSession";

export const registerCallListeners = (socket, dispatch, getState) => {
    if (!socket) return () => {};

    const setup1to1PeerManager = (targetPhone) => {
        const manager = createCallPeerManager({
            onIceCandidate: (candidate) => {
                if (socket?.connected && targetPhone) {
                    socket.emit("iceCandidate", { to: targetPhone, candidate });
                }
            },
            onRemoteStream: (stream) => {
                setCallRemoteStream(stream);
                dispatch(setCallPhase(CALL_PHASES.ACTIVE));
            },
            onConnectionStateChange: (state) => {
                const normalized = String(state || "").toLowerCase();
                if (normalized === "connected") {
                    dispatch(setCallPhase(CALL_PHASES.ACTIVE));
                    dispatch(setCallError(null));
                } else if (normalized === "disconnected" || normalized === "failed") {
                    console.warn(`WebRTC connection state changed to ${normalized}.`);
                    dispatch(setCallError("Reconnecting call..."));
                }
            },
        });

        const localStream = getCallLocalStream();
        if (localStream) {
            manager.addLocalStream(localStream);
        }
        return manager;
    };

    const handleIncomingCall = (payload) => {
        const callerPhone = payload?.from || payload?.caller?.phone_number;
        console.log("[Call 📞] Incoming call received from:", callerPhone);
        dispatch(
            setIncomingCall({
                callId: payload.callId,
                from: callerPhone,
                caller: payload?.caller || { phone_number: callerPhone },
                callType: payload.callType || "AUDIO",
                chatId: payload.chatId,
            })
        );
    };

    const handleAcceptCall = async (payload) => {
        console.log("[Call 📞] Call accepted by peer. Creating WebRTC offer...");
        dispatch(setCallData(payload));
        dispatch(setCallPhase(CALL_PHASES.CONNECTING));

        const callState = getState?.()?.call?.call;
        const targetPhone =
            payload?.from ||
            payload?.to ||
            callState?.recipient?.phone_number ||
            callState?.recipient_id ||
            callState?.otherParticipant?.phone_number ||
            callState?.caller?.phone_number ||
            callState?.from ||
            callState?.to;

        if (targetPhone) {
            try {
                const manager = setup1to1PeerManager(targetPhone);
                const offer = await manager.createOffer();
                console.log("[Call 📞] WebRTC offer created & emitted to:", targetPhone);
                if (socket?.connected) {
                    socket.emit("webrtcOffer", { to: targetPhone, offer });
                }
            } catch (err) {
                console.error("[Call 📞] Failed to create 1:1 WebRTC offer:", err);
                dispatch(setCallError("Failed to establish WebRTC connection."));
                dispatch(setCallPhase(CALL_PHASES.FAILED));
            }
        }
    };

    const handleWebrtcOffer = async (payload) => {
        const fromPhone = payload?.from;
        if (!fromPhone || !payload?.offer) return;
        console.log("[Call 📞] WebRTC offer received from:", fromPhone, ". Creating answer...");

        try {
            const manager = setup1to1PeerManager(fromPhone);
            const answer = await manager.handleOffer(payload.offer);
            console.log("[Call 📞] WebRTC answer created & emitted to:", fromPhone);

            if (socket?.connected) {
                socket.emit("webrtcAnswer", { to: fromPhone, answer });
            }
            dispatch(setCallPhase(CALL_PHASES.ACTIVE));
            dispatch(setCallError(null));
        } catch (err) {
            console.error("[Call 📞] Failed to handle 1:1 WebRTC offer:", err);
        }
    };

    const handleWebrtcAnswer = async (payload) => {
        if (!payload?.answer) return;
        console.log("[Call 📞] WebRTC answer received.");

        const manager = getCallPeerManager();
        if (manager) {
            try {
                if (manager.pc && manager.pc.signalingState === "stable") {
                    console.log("[Call 📞] WebRTC connection already stable, skipping redundant answer.");
                    dispatch(setCallPhase(CALL_PHASES.ACTIVE));
                    dispatch(setCallError(null));
                    return;
                }
                await manager.handleAnswer(payload.answer);
                console.log("[Call 📞] WebRTC answer applied. Call active.");
                dispatch(setCallPhase(CALL_PHASES.ACTIVE));
                dispatch(setCallError(null));
            } catch (err) {
                if (err?.name === "InvalidStateError" || err?.message?.includes("stable")) {
                    console.warn("[Call 📞] WebRTC answer arrived while already in stable state:", err.message);
                    dispatch(setCallPhase(CALL_PHASES.ACTIVE));
                    dispatch(setCallError(null));
                } else {
                    console.error("[Call 📞] Failed to handle 1:1 WebRTC answer:", err);
                }
            }
        }
    };

    const handleIceCandidate = async (payload) => {
        if (!payload?.candidate) return;

        const manager = getCallPeerManager();
        if (manager) {
            try {
                await manager.addIceCandidate(payload.candidate);
                console.log("[Call 📞] ICE candidate added successfully.");
            } catch (err) {
                console.error("[Call 📞] Failed to add 1:1 ICE candidate:", err);
            }
        } else {
            console.log("[Call 📞] Buffering early ICE candidate before peerManager creation.");
            addEarlyIceCandidate(payload.candidate);
        }
    };

    const handleToggleMic = (payload) => {
        if (typeof payload?.micOn === "boolean") {
            dispatch(setRemoteMicEnabled(payload.micOn));
        }
    };

    const handleToggleCamera = (payload) => {
        if (typeof payload?.cameraOn === "boolean") {
            dispatch(setRemoteCameraEnabled(payload.cameraOn));
        }
    };

    const getActivePeerId = () => {
        const call = getState?.()?.call?.call;
        if (!call) return null;
        return (
            call.caller?.phone_number ||
            call.recipient?.phone_number ||
            call.otherParticipant?.phone_number ||
            call.from ||
            call.to ||
            null
        );
    };

    const handleStartScreenShare = (payload) => {
        const activePeer = getActivePeerId();
        if (
            payload?.from &&
            activePeer &&
            String(payload.from) !== String(activePeer)
        ) {
            return;
        }
        dispatch(setRemoteScreenSharing(true));
    };

    const handleStopScreenShare = (payload) => {
        const activePeer = getActivePeerId();
        if (
            payload?.from &&
            activePeer &&
            String(payload.from) !== String(activePeer)
        ) {
            return;
        }
        dispatch(setRemoteScreenSharing(false));
    };

    const handleRejectCall = (payload) => {
        const errorMessage =
            payload?.reason === "timeout" || payload?.reason === "no_answer"
                ? "No answer"
                : "Declined";
        dispatch(setCallError(errorMessage));
        dispatch(setCallPhase(CALL_PHASES.FAILED));

        setTimeout(() => {
            clearCallSession();
            dispatch(resetCall());
        }, 2500);
    };

    const handleEndCall = () => {
        const currentPhase = getState?.()?.call?.phase;

        clearCallSession();

        if (currentPhase === CALL_PHASES.RINGING || currentPhase === CALL_PHASES.CALLING || currentPhase === CALL_PHASES.CONNECTING) {
            dispatch(resetCall());
        } else {
            dispatch(setCallPhase(CALL_PHASES.ENDED));
            setTimeout(() => {
                dispatch(resetCall());
            }, 1000);
        }
    };

    const handleErrorEvent = (payload) => {
        const errorMsg = payload?.error || payload?.message || "";
        console.warn("[Call 📞] Call status event from socket:", errorMsg);

        if (
            errorMsg.includes("No matching incoming call") ||
            errorMsg.includes("no longer active") ||
            errorMsg.includes("already ended") ||
            errorMsg.includes("No call with this user")
        ) {
            clearCallSession();
            dispatch(resetCall());
            return;
        }

        dispatch(setCallError(errorMsg));
        dispatch(setCallPhase(CALL_PHASES.FAILED));
        clearCallSession();
        setTimeout(() => {
            dispatch(resetCall());
        }, 2000);
    };

    const handlePeerReconnecting = () => {
        console.log("[Call 📞] Peer is reconnecting...");
        dispatch(setCallError("Peer is reconnecting..."));
    };

    const handlePeerReconnected = () => {
        console.log("[Call 📞] Peer reconnected!");
        dispatch(setCallError(null));
    };

    const handleActiveCallState = async (payload) => {
        console.log("[Call 📞] Active call state received on reconnect:", payload);
        const isVideo = payload?.callType === "VIDEO";
        dispatch(
            setCallData({
                callId: payload.callId,
                caller: { phone_number: payload.caller },
                recipient: { phone_number: payload.callee },
                callType: payload.callType,
                chatId: payload.chatId,
                otherParticipant: { phone_number: payload.otherParticipant },
                connectedAt: payload.connectedAt || Date.now(),
            })
        );
        dispatch(setCallPhase(CALL_PHASES.CONNECTING));
        dispatch(setCallError(null));

        try {
            const stream = isVideo
                ? await getVideoCallStream()
                : await getAudioCallStream();
            setCallLocalStream(stream);

            const targetPhone = payload.otherParticipant;
            if (targetPhone) {
                const manager = setup1to1PeerManager(targetPhone);
                const offer = await manager.createOffer();
                if (socket?.connected) {
                    socket.emit("webrtcOffer", { to: targetPhone, offer });
                }
            }
        } catch (err) {
            console.error("[Call 📞] Failed to restore media/WebRTC on reconnect:", err);
        }
    };

    socket.on("incomingCall", handleIncomingCall);
    socket.on("acceptCall", handleAcceptCall);
    socket.on("webrtcOffer", handleWebrtcOffer);
    socket.on("webrtcAnswer", handleWebrtcAnswer);
    socket.on("iceCandidate", handleIceCandidate);
    socket.on("toggleMic", handleToggleMic);
    socket.on("toggleCamera", handleToggleCamera);
    socket.on("startScreenShare", handleStartScreenShare);
    socket.on("stopScreenShare", handleStopScreenShare);
    socket.on("rejectCall", handleRejectCall);
    socket.on("endCall", handleEndCall);
    socket.on("errorEvent", handleErrorEvent);
    socket.on("peerReconnecting", handlePeerReconnecting);
    socket.on("peerReconnected", handlePeerReconnected);
    socket.on("activeCallState", handleActiveCallState);

    // If refreshing during an active 1-1 call, immediately restore local stream
    const currentCall = getState?.()?.call?.call;
    const currentPhase = getState?.()?.call?.phase;
    if (currentCall && (currentPhase === CALL_PHASES.ACTIVE || currentPhase === CALL_PHASES.CONNECTING)) {
        const isVideo = currentCall.callType === "VIDEO";
        (async () => {
            try {
                const stream = isVideo ? await getVideoCallStream() : await getAudioCallStream();
                setCallLocalStream(stream);
            } catch (err) {
                console.warn("[Call 📞] Media restore notice on refresh:", err);
            }
        })();
    }

    const checkActiveCall = () => {
        if (socket?.connected) {
            console.log("[Call 📞] Socket connected, checking active 1-1 call state...");
            socket.emit("getCallState");
        }
    };

    socket.on("connect", checkActiveCall);
    if (socket?.connected) {
        checkActiveCall();
    }

    return () => {
        socket.off("connect", checkActiveCall);
        socket.off("incomingCall", handleIncomingCall);
        socket.off("acceptCall", handleAcceptCall);
        socket.off("webrtcOffer", handleWebrtcOffer);
        socket.off("webrtcAnswer", handleWebrtcAnswer);
        socket.off("iceCandidate", handleIceCandidate);
        socket.off("toggleMic", handleToggleMic);
        socket.off("toggleCamera", handleToggleCamera);
        socket.off("startScreenShare", handleStartScreenShare);
        socket.off("stopScreenShare", handleStopScreenShare);
        socket.off("rejectCall", handleRejectCall);
        socket.off("endCall", handleEndCall);
        socket.off("errorEvent", handleErrorEvent);
        socket.off("peerReconnecting", handlePeerReconnecting);
        socket.off("peerReconnected", handlePeerReconnected);
        socket.off("activeCallState", handleActiveCallState);
    };
};