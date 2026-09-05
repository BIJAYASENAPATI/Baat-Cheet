import { useEffect } from "react";
import { useSelector } from "react-redux";
import { ringtoneManager } from "../utils/ringtoneManager";
import { CALL_DIRECTION, CALL_PHASES } from "../webrtc/callConstants";

export const useCallRingtone = () => {
    const { phase, direction } = useSelector((state) => state.call);
    const incomingGroupCall = useSelector(
        (state) => state.groupCall?.incomingGroupCall
    );

    useEffect(() => {
        if (
            direction === CALL_DIRECTION.OUTGOING &&
            (phase === CALL_PHASES.CALLING ||
                phase === CALL_PHASES.RINGING ||
                phase === CALL_PHASES.REQUESTING_MEDIA ||
                phase === CALL_PHASES.CONNECTING)
        ) {
            ringtoneManager.playOutgoingRing();
        } else if (
            (direction === CALL_DIRECTION.INCOMING &&
                (phase === CALL_PHASES.RINGING || phase === CALL_PHASES.CONNECTING)) ||
            incomingGroupCall
        ) {
            ringtoneManager.playIncomingRing();
        } else {
            ringtoneManager.stop();
        }

        return () => {
            ringtoneManager.stop();
        };
    }, [phase, direction, incomingGroupCall]);
};
