import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import { useAuth } from "./useAuth";
import {
    getVideoCallStream,
    getAudioCallStream,
    getUserMediaStream,
    stopMediaStream,
    setAudioTrackEnabled,
    setVideoTrackEnabled,
    getMediaErrorMessage,
} from "../webrtc/media";
import {
    setGroupLocalStream,
    getGroupLocalStream,
    getAllGroupPeerManagers,
    clearGroupCallSession,
} from "../webrtc/groupCallSession";
import { GROUP_CALL_PHASES } from "../webrtc/groupCallConstants";
import { CALL_PHASES } from "../webrtc/callConstants";
import {
    beginJoinGroupCall,
    setGroupCallPhase,
    setGroupCallError,
    setGroupMicEnabled,
    setGroupCameraEnabled,
    resetGroupCall,
} from "../store/slices/groupCallSlice";

export const useGroupCall = () => {
    const dispatch = useDispatch();
    const { user } = useAuth();
    const directCallPhase = useSelector((state) => state.call?.phase);
    const groupCallState = useSelector((state) => state.groupCall);

    const startOrJoinGroupCall = useCallback(
        async ({ chatId, video = true }) => {
            if (!chatId || !user?.phone_number) return;

            const isDirectCallBusy =
                directCallPhase && directCallPhase !== CALL_PHASES.IDLE;
            const isGroupCallBusy =
                groupCallState.phase !== GROUP_CALL_PHASES.IDLE &&
                groupCallState.phase !== GROUP_CALL_PHASES.ENDED &&
                groupCallState.phase !== GROUP_CALL_PHASES.FAILED;

            if (isDirectCallBusy || isGroupCallBusy) {
                dispatch(setGroupCallError("You are already in a call."));
                return;
            }

            const socket = getSocket();
            if (!socket?.connected) {
                dispatch(
                    setGroupCallError("Realtime connection is unavailable.")
                );
                return;
            }

            let stream = null;
            try {
                dispatch(
                    beginJoinGroupCall({
                        chatId,
                        localUserId: user.phone_number,
                        video: !!video,
                    })
                );
                dispatch(setGroupCallPhase(GROUP_CALL_PHASES.JOINING));

                try {
                    stream = video
                        ? await getVideoCallStream()
                        : await getAudioCallStream();
                } catch (videoErr) {
                    // Fallback to audio if camera fails
                    stream = await getAudioCallStream();
                }

                if (stream) {
                    setGroupLocalStream(stream);
                }

                try {
                    sessionStorage.setItem(
                        "activeGroupCallSession",
                        JSON.stringify({
                            chatId,
                            video: !!video,
                            localUserId: user?.phone_number,
                            startedAt: groupCallState.startedAt || Date.now(),
                            joinedAt: groupCallState.joinedAt || Date.now(),
                        })
                    );
                } catch (_) {}

                socket.emit("startGroupCall", {
                    chat_id: chatId,
                    call_type: video ? "VIDEO" : "AUDIO",
                });
                socket.emit("joinCall", { chat_id: chatId });
            } catch (error) {
                try {
                    sessionStorage.removeItem("activeGroupCallSession");
                } catch (_) {}
                if (stream) {
                    stopMediaStream(stream);
                }
                dispatch(setGroupCallError(getMediaErrorMessage(error)));
            }
        },
        [
            dispatch,
            user?.phone_number,
            directCallPhase,
            groupCallState.phase,
        ]
    );

    const toggleGroupMic = useCallback(() => {
        const nextState = !groupCallState.isMicEnabled;
        const localStream = getGroupLocalStream();
        if (localStream) {
            setAudioTrackEnabled(localStream, nextState);
        }
        dispatch(setGroupMicEnabled(nextState));
    }, [dispatch, groupCallState.isMicEnabled]);

    const toggleGroupCamera = useCallback(async () => {
        const nextState = !groupCallState.isCameraEnabled;
        const localStream = getGroupLocalStream();

        if (!nextState) {
            if (localStream) {
                setVideoTrackEnabled(localStream, false);
            }
            dispatch(setGroupCameraEnabled(false));
            return;
        }

        let hasValidVideoTrack = false;
        if (localStream) {
            const videoTracks = localStream.getVideoTracks();
            if (videoTracks.length > 0 && videoTracks[0].readyState === "live") {
                setVideoTrackEnabled(localStream, true);
                hasValidVideoTrack = true;
            }
        }

        if (!hasValidVideoTrack) {
            try {
                const videoMediaStream = await getUserMediaStream({
                    audio: false,
                    video: { facingMode: "user" },
                });
                const newVideoTrack = videoMediaStream.getVideoTracks()[0];
                if (newVideoTrack) {
                    if (localStream) {
                        localStream.getVideoTracks().forEach((track) => {
                            localStream.removeTrack(track);
                            track.stop();
                        });
                        localStream.addTrack(newVideoTrack);
                        setGroupLocalStream(localStream);
                    }

                    const activePeers = getAllGroupPeerManagers();
                    activePeers.forEach((manager) => {
                        if (manager && manager.pc) {
                            try {
                                manager.replaceVideoTrack(newVideoTrack);
                            } catch (_) {
                                try {
                                    manager.pc.addTrack(newVideoTrack, localStream);
                                } catch (__) {}
                            }
                        }
                    });
                }
            } catch (error) {
                console.error("Failed to turn on camera for group call:", error);
                dispatch(setGroupCallError(getMediaErrorMessage(error)));
                return;
            }
        }

        dispatch(setGroupCameraEnabled(true));
    }, [dispatch, groupCallState.isCameraEnabled]);

    const leaveGroupCall = useCallback(() => {
        try {
            sessionStorage.removeItem("activeGroupCallSession");
        } catch (_) {}
        const socket = getSocket();
        const chatId = groupCallState.chatId;

        if (socket?.connected && chatId) {
            if (groupCallState.screenSharerUserId && groupCallState.screenSharerUserId === user?.phone_number) {
                socket.emit("groupScreenShareStop", { chat_id: chatId });
            }
            socket.emit("leaveCall", { chat_id: chatId });
        }

        clearGroupCallSession();
        dispatch(resetGroupCall());
    }, [dispatch, groupCallState.chatId, groupCallState.screenSharerUserId, user?.phone_number]);

    return {
        groupCallState,
        startOrJoinGroupCall,
        toggleGroupMic,
        toggleGroupCamera,
        leaveGroupCall,
    };
};
