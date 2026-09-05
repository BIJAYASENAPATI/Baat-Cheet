import { useCallback, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    isScreenShareSupported,
    getScreenShareStream,
    getScreenVideoTrack,
    stopScreenShareStream,
} from "../webrtc/screenShare";
import {
    getGroupLocalStream,
    getAllGroupPeerManagers,
    setGroupScreenStream,
    getGroupScreenStream,
    clearGroupScreenStream,
} from "../webrtc/groupCallSession";
import { setGroupScreenSharing } from "../store/slices/groupCallSlice";

export const useGroupScreenShare = () => {
    const dispatch = useDispatch();
    const groupCallState = useSelector((state) => state.groupCall);
    const localUserId = useSelector((state) => state.auth?.user?.phone_number);
    const [isStarting, setIsStarting] = useState(false);
    const wasCameraEnabledRef = useRef(groupCallState.isCameraEnabled);

    const isScreenSharing = groupCallState.screenSharerUserId === localUserId;

    const stopGroupScreenShare = useCallback(
        async ({ notifyServer = true } = {}) => {
            const screenStream = getGroupScreenStream();
            const socket = getSocket();
            const chatId = groupCallState.chatId;

            if (screenStream) {
                const screenTrack = getScreenVideoTrack(screenStream);
                if (screenTrack) {
                    screenTrack.onended = null;
                }
                stopScreenShareStream(screenStream);
                clearGroupScreenStream();
            }

            // Restore camera track to all active peer connections
            const localStream = getGroupLocalStream();
            const cameraTrack = localStream?.getVideoTracks()?.find((t) => t.readyState === "live") || null;

            const activePeers = getAllGroupPeerManagers();
            for (const [peerId, manager] of activePeers.entries()) {
                if (manager) {
                    try {
                        await manager.replaceVideoTrack(cameraTrack);
                    } catch (e) {
                        console.warn(`Failed to restore camera track for group peer ${peerId}`, e);
                    }
                }
            }

            if (notifyServer && socket?.connected && chatId) {
                socket.emit("groupScreenShareStop", { chat_id: chatId });
            }

            dispatch(setGroupScreenSharing({ userId: localUserId, isScreenSharing: false }));
        },
        [dispatch, groupCallState.chatId, localUserId]
    );

    const startGroupScreenShare = useCallback(
        async ({ includeAudio = true } = {}) => {
            if (!isScreenShareSupported()) {
                alert("Screen sharing is not supported by this browser.");
                return;
            }

            const socket = getSocket();
            const chatId = groupCallState.chatId;
            if (!socket?.connected || !chatId) return;

            // Check if someone else is already sharing
            if (groupCallState.screenSharerUserId && groupCallState.screenSharerUserId !== localUserId) {
                alert("Screen share is already active by another participant.");
                return;
            }

            setIsStarting(true);
            let capturedStream = null;

            try {
                wasCameraEnabledRef.current = groupCallState.isCameraEnabled;
                capturedStream = await getScreenShareStream({ includeAudio });
                const screenTrack = getScreenVideoTrack(capturedStream);

                if (!screenTrack) {
                    throw new Error("No screen track provided.");
                }

                // Replace video track on ALL group peer managers
                const activePeers = getAllGroupPeerManagers();
                for (const [peerId, manager] of activePeers.entries()) {
                    if (manager) {
                        try {
                            await manager.replaceVideoTrack(screenTrack);
                        } catch (e) {
                            console.warn(`Failed to replace track for peer ${peerId}`, e);
                        }
                    }
                }

                setGroupScreenStream(capturedStream);

                // Handle browser's native "Stop sharing" bar click
                screenTrack.onended = () => {
                    stopGroupScreenShare({ notifyServer: true });
                };

                socket.emit("groupScreenShareStart", { chat_id: chatId });
                dispatch(setGroupScreenSharing({ userId: localUserId, isScreenSharing: true }));
            } catch (err) {
                if (capturedStream) {
                    stopScreenShareStream(capturedStream);
                }
                console.error("Failed to start group screen share:", err);
            } finally {
                setIsStarting(false);
            }
        },
        [dispatch, groupCallState.chatId, groupCallState.isCameraEnabled, groupCallState.screenSharerUserId, localUserId, stopGroupScreenShare]
    );

    const toggleGroupScreenShare = useCallback(async () => {
        if (isScreenSharing) {
            await stopGroupScreenShare({ notifyServer: true });
        } else {
            await startGroupScreenShare();
        }
    }, [isScreenSharing, startGroupScreenShare, stopGroupScreenShare]);

    return {
        isScreenSharing,
        isStarting,
        startGroupScreenShare,
        stopGroupScreenShare,
        toggleGroupScreenShare,
    };
};
