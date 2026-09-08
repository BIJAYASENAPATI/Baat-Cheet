import { useCallback, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    isScreenShareSupported,
    getScreenShareStream,
    getScreenVideoTrack,
    normalizeScreenShareError,
    stopScreenShareStream,
    SCREEN_SHARE_ERROR_CODES,
} from "../webrtc/screenShare";
import {
    setCallScreenStream,
    getCallScreenStream,
    clearCallScreenStream,
    getCallLocalStream,
    getCallPeerManager,
} from "../webrtc/callSession";
import { CALL_PHASES } from "../webrtc/callConstants";
import {
    setScreenSharing,
    setScreenShareError,
} from "../store/slices/callSlice";

export const useScreenShare = () => {
    const dispatch = useDispatch();
    const { call, phase, isScreenSharing } = useSelector(
        (state) => state.call
    );
    const currentUser = useSelector((state) => state.auth.user);
    const [isStarting, setIsStarting] = useState(false);
    const startPendingRef = useRef(false);

    const getRemotePhoneNumber = useCallback(() => {
        if (!call) return null;
        const myPhone = currentUser?.phone_number;

        if (call.from && call.from !== myPhone) {
            return call.from;
        }
        if (call.caller?.phone_number && call.caller.phone_number !== myPhone) {
            return call.caller.phone_number;
        }
        if (call.recipient?.phone_number && call.recipient.phone_number !== myPhone) {
            return call.recipient.phone_number;
        }
        if (call.recipient_id && call.recipient_id !== myPhone) {
            return call.recipient_id;
        }
        if (call.to && call.to !== myPhone) {
            return call.to;
        }
        if (call.otherParticipant?.phone_number && call.otherParticipant.phone_number !== myPhone) {
            return call.otherParticipant.phone_number;
        }
        return (
            call.to ||
            call.recipient_id ||
            call.recipient?.phone_number ||
            call.otherParticipant?.phone_number ||
            null
        );
    }, [call, currentUser?.phone_number]);

    const restoreCameraTrack = useCallback(async () => {
        const peerManager = getCallPeerManager();
        if (!peerManager) return false;

        const localStream = getCallLocalStream();
        const cameraTrack =
            localStream
                ?.getVideoTracks?.()
                ?.find((track) => track.readyState === "live") ?? null;

        await peerManager.replaceVideoTrack(cameraTrack);
        return Boolean(cameraTrack);
    }, []);

    const stopScreenShare = useCallback(
        async ({ notifyPeer = true } = {}) => {
            const screenStream = getCallScreenStream();
            const remotePhone = getRemotePhoneNumber();
            const socket = getSocket();

            if (!screenStream) {
                dispatch(setScreenSharing(false));
                return;
            }

            const screenTrack = getScreenVideoTrack(screenStream);
            if (screenTrack) {
                screenTrack.onended = null;
            }

            try {
                await restoreCameraTrack();

                clearCallScreenStream();

                if (notifyPeer && socket?.connected && remotePhone) {
                    socket.emit("stopScreenShare", { to: remotePhone });
                }

                dispatch(setScreenSharing(false));
                dispatch(setScreenShareError(null));
            } catch (error) {
                console.error("Failed to restore camera video track during stopScreenShare:", error);

                clearCallScreenStream();

                if (notifyPeer && socket?.connected && remotePhone) {
                    socket.emit("stopScreenShare", { to: remotePhone });
                }

                dispatch(setScreenSharing(false));
                dispatch(
                    setScreenShareError(
                        "Screen sharing stopped, but camera could not be restored."
                    )
                );
            }
        },
        [dispatch, getRemotePhoneNumber, restoreCameraTrack]
    );

    const startScreenShare = useCallback(
        async ({ includeAudio = true } = {}) => {
            if (startPendingRef.current || getCallScreenStream()) {
                return;
            }

            dispatch(setScreenShareError(null));

            if (!isScreenShareSupported()) {
                dispatch(
                    setScreenShareError(
                        "Screen sharing is not supported by this browser."
                    )
                );
                return;
            }

            if (phase !== CALL_PHASES.ACTIVE) {
                dispatch(
                    setScreenShareError("Cannot start screen share: call session is invalid.")
                );
                return;
            }

            const remotePhone = getRemotePhoneNumber();
            const socket = getSocket();

            if (!remotePhone || !socket?.connected) {
                dispatch(
                    setScreenShareError("Cannot start screen share: call session is invalid.")
                );
                return;
            }

            startPendingRef.current = true;
            setIsStarting(true);
            let capturedStream = null;

            try {
                capturedStream = await getScreenShareStream({ includeAudio });

                const screenTrack = getScreenVideoTrack(capturedStream);
                if (!screenTrack) {
                    const err = new Error("Screen capture did not provide a video track.");
                    err.code = SCREEN_SHARE_ERROR_CODES.NO_VIDEO_TRACK;
                    throw err;
                }

                // Post-picker session validation: verify call is still active
                const peerManager = getCallPeerManager();
                if (!peerManager) {
                    stopScreenShareStream(capturedStream);
                    capturedStream = null;
                    return;
                }

                // Replace track on RTCPeerConnection BEFORE storing or emitting
                await peerManager.replaceVideoTrack(screenTrack);

                setCallScreenStream(capturedStream);

                screenTrack.onended = () => {
                    stopScreenShare({ notifyPeer: true });
                };

                socket.emit("startScreenShare", {
                    to: remotePhone,
                    includeAudio: Boolean(includeAudio),
                });

                dispatch(setScreenSharing(true));
                capturedStream = null;
            } catch (err) {
                if (capturedStream) {
                    stopScreenShareStream(capturedStream);
                    capturedStream = null;
                }

                const normalized = normalizeScreenShareError(err);
                dispatch(setScreenShareError(normalized.message));
            } finally {
                startPendingRef.current = false;
                setIsStarting(false);
            }
        },
        [phase, getRemotePhoneNumber, dispatch, stopScreenShare]
    );

    const toggleScreenShare = useCallback(
        async (options) => {
            if (isScreenSharing) {
                await stopScreenShare({ notifyPeer: true });
            } else {
                await startScreenShare(options);
            }
        },
        [isScreenSharing, startScreenShare, stopScreenShare]
    );

    const dismissScreenShareError = useCallback(() => {
        dispatch(setScreenShareError(null));
    }, [dispatch]);

    return {
        isScreenSharing,
        isStarting,
        startScreenShare,
        stopScreenShare,
        toggleScreenShare,
        dismissScreenShareError,
    };
};
