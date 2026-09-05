import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import { clearCallSession } from "../webrtc/callSession";
import { setCallPhase, resetCall } from "../store/slices/callSlice";
import { CALL_PHASES } from "../webrtc/callConstants";

export const useCallLifecycle = () => {
    const dispatch = useDispatch();
    const { call, phase } = useSelector((state) => state.call);

    const endCurrentCall = useCallback(() => {
        const socket = getSocket();
        const targetNumber =
            call?.recipient?.phone_number ||
            call?.caller?.phone_number ||
            call?.recipient_id ||
            call?.otherParticipant?.phone_number ||
            call?.to ||
            call?.from;

        dispatch(setCallPhase(CALL_PHASES.ENDING));

        if (socket?.connected && targetNumber) {
            socket.emit("endCall", { to: targetNumber });
        }

        clearCallSession();
        dispatch(resetCall());
    }, [call, dispatch]);

    return {
        phase,
        endCurrentCall,
    };
};
