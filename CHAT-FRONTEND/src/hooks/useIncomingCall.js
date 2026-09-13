import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    getAudioCallStream,
    getVideoCallStream,
    stopMediaStream,
    getMediaErrorMessage,
} from "../webrtc/media";
import { setCallLocalStream, clearCallSession } from "../webrtc/callSession";
import { CALL_PHASES, CALL_TYPES, CALL_DIRECTION } from "../webrtc/callConstants";
import {
    setCallPhase,
    setCallError,
    resetCall,
} from "../store/slices/callSlice";

export const useIncomingCall = () => {
    const dispatch = useDispatch();
    const { call, phase, direction } = useSelector((state) => state.call);

    const acceptCall = useCallback(async () => {
        const socket = getSocket();

        // Prevent accepting if call is missing or no longer strictly in RINGING phase
        if (!call || direction !== CALL_DIRECTION.INCOMING || phase !== CALL_PHASES.RINGING) {
            console.warn("[Call 📞] acceptCall ignored: Call is no longer ringing.", { phase, direction });
            return;
        }

        const callerNumber =
            call.caller?.phone_number ||
            call.from ||
            call.recipient?.phone_number ||
            call.caller?.id ||
            call.to;

        if (!socket?.connected) {
            console.warn("acceptCall: Socket disconnected, attempting connection...");
            socket?.connect();
        }

        let stream = null;
        try {
            dispatch(setCallPhase(CALL_PHASES.REQUESTING_MEDIA));

            // Resume any suspended AudioContext due to browser autoplay policies on mobile touch
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    const ctx = new AudioCtx();
                    if (ctx.state === "suspended") {
                        ctx.resume().catch(() => {});
                    }
                }
            } catch {
                // Ignore audio context resume failure
            }

            stream =
                call.callType === CALL_TYPES.VIDEO
                    ? await getVideoCallStream()
                    : await getAudioCallStream();

            setCallLocalStream(stream);

            dispatch(setCallPhase(CALL_PHASES.CONNECTING));

            const currentSocket = getSocket();
            if (currentSocket?.connected && callerNumber) {
                console.log("[Call 📞] Emitting acceptCall to:", callerNumber);
                currentSocket.emit("acceptCall", {
                    to: callerNumber,
                });
            } else {
                console.error("acceptCall: Socket still not connected or missing caller number", { callerNumber });
            }
        } catch (error) {
            console.error("acceptCall failed:", error);
            if (stream) {
                stopMediaStream(stream);
            }

            clearCallSession();
            dispatch(setCallError(getMediaErrorMessage(error)));
            dispatch(setCallPhase(CALL_PHASES.FAILED));
            setTimeout(() => {
                dispatch(resetCall());
            }, 3500);
        }
    }, [call, phase, direction, dispatch]);

    const rejectCall = useCallback(() => {
        const socket = getSocket();
        const callerNumber =
            call?.caller?.phone_number ||
            call?.from ||
            call?.recipient?.phone_number ||
            call?.to;

        if (socket?.connected && callerNumber) {
            socket.emit("rejectCall", {
                to: callerNumber,
            });
        }

        clearCallSession();
        dispatch(resetCall());
    }, [call, dispatch]);

    return {
        acceptCall,
        rejectCall,
    };
};
