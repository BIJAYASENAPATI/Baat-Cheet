import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    getAudioCallStream,
    getVideoCallStream,
    stopMediaStream,
    getMediaErrorMessage,
    createSilentMediaStream,
} from "../webrtc/media";
import {
    setCallLocalStream,
    clearCallSession,
    getCallPeerManager,
} from "../webrtc/callSession";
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

        // Prevent accepting if call is missing or already ended
        if (!call || direction !== CALL_DIRECTION.INCOMING || (phase !== CALL_PHASES.RINGING && phase !== CALL_PHASES.REQUESTING_MEDIA)) {
            console.warn("[Call 📞] acceptCall ignored: Call is no longer ringing.", { phase, direction });
            return;
        }

        const callerNumber =
            call.caller?.phone_number ||
            call.from ||
            call.recipient?.phone_number ||
            call.caller?.id ||
            call.to;

        // 1. Resume any suspended AudioContext due to browser autoplay policies on mobile touch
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

        dispatch(setCallPhase(CALL_PHASES.REQUESTING_MEDIA));

        // 2. Immediately request user media inside the direct user touch handler
        // This triggers the native browser camera & microphone permission popup!
        let stream = null;
        try {
            stream =
                call.callType === CALL_TYPES.VIDEO
                    ? await getVideoCallStream()
                    : await getAudioCallStream();

            setCallLocalStream(stream);
        } catch (error) {
            console.warn("[Call 📞] Media stream capture failed during accept:", error);
            const errMsg = getMediaErrorMessage(error);
            dispatch(setCallError(errMsg));
            const fallbackStream = createSilentMediaStream({ video: call.callType === CALL_TYPES.VIDEO });
            setCallLocalStream(fallbackStream);
        }

        // 3. Emit acceptCall AFTER localStream is populated in callSession
        // Now when the caller receives acceptCall and sends an offer, callee already has localStream ready!
        if (socket?.connected && callerNumber) {
            console.log("[Call 📞] Emitting acceptCall to:", callerNumber);
            socket.emit("acceptCall", {
                to: callerNumber,
            });
        } else if (!socket?.connected) {
            console.warn("acceptCall: Socket disconnected, attempting connection...");
            socket?.connect();
            if (callerNumber) {
                socket?.emit("acceptCall", { to: callerNumber });
            }
        }

        dispatch(setCallPhase(CALL_PHASES.CONNECTING));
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
