import { useSelector, useDispatch } from "react-redux";
import OutgoingCallModal from "./OutgoingCallModal";
import IncomingCallModal from "./IncomingCallModal";
import IncomingGroupCallModal from "./IncomingGroupCallModal";
import ActiveCallPanel from "./ActiveCallPanel";
import ActiveVideoCallPanel from "./ActiveVideoCallPanel";
import ActiveGroupCallPanel from "./ActiveGroupCallPanel";
import RemoteAudio from "./RemoteAudio";
import { useCallLifecycle } from "../../hooks/useCallLifecycle";
import { useCallRingtone } from "../../hooks/useCallRingtone";
import { selectGroupCallInProgress } from "../../store/selectors/groupCallSelectors";
import { CALL_DIRECTION, CALL_PHASES, CALL_TYPES } from "../../webrtc/callConstants";
import { setMinimizedCall } from "../../store/slices/callSlice";
import { useCallDuration, formatCallDuration } from "../../hooks/useCallDuration";
import "./Calls.css";

import MinimizedFloatingCallWidget from "./MinimizedFloatingCallWidget";
import MinimizedFloatingGroupCallWidget from "./MinimizedFloatingGroupCallWidget";

const CallOverlay = () => {
    const dispatch = useDispatch();
    useCallRingtone();
    const { call, direction, phase, isMinimized, connectedAt } = useSelector((state) => state.call);
    const incomingGroupCall = useSelector(
        (state) => state.groupCall.incomingGroupCall
    );
    const isGroupCallActive = useSelector(selectGroupCallInProgress);
    const isGroupCallMinimized = useSelector(
        (state) => state.groupCall.isMinimized
    );
    const { endCurrentCall } = useCallLifecycle();
    const duration = useCallDuration(connectedAt);

    const isCallActiveOrCalling =
        phase === CALL_PHASES.ACTIVE ||
        phase === CALL_PHASES.CALLING ||
        phase === CALL_PHASES.RINGING ||
        phase === CALL_PHASES.CONNECTING ||
        phase === CALL_PHASES.REQUESTING_MEDIA;

    return (
        <>
            {isCallActiveOrCalling && <RemoteAudio />}
            {(() => {
                if (incomingGroupCall && !isGroupCallActive && phase === CALL_PHASES.IDLE) {
                    return (
                        <div className="global-call-overlay-container">
                            <IncomingGroupCallModal />
                        </div>
                    );
                }

                if (isGroupCallActive) {
                    if (isGroupCallMinimized) {
                        return <MinimizedFloatingGroupCallWidget />;
                    }
                    return <ActiveGroupCallPanel />;
                }

                // Render Floating Draggable Picture-in-Picture Call Widget when minimized!
                if (isMinimized && isCallActiveOrCalling) {
                    return <MinimizedFloatingCallWidget onEndCall={endCurrentCall} />;
                }

                if (phase === CALL_PHASES.ACTIVE || phase === CALL_PHASES.CONNECTING) {
                    if (!call || (!call.recipient && !call.caller)) {
                        return null;
                    }
                    if (call?.callType === CALL_TYPES.VIDEO) {
                        return <ActiveVideoCallPanel onEndCall={endCurrentCall} />;
                    }
                    return <ActiveCallPanel onEndCall={endCurrentCall} />;
                }

                if (direction === CALL_DIRECTION.OUTGOING || phase === CALL_PHASES.REQUESTING_MEDIA || phase === CALL_PHASES.CALLING) {
                    return <OutgoingCallModal onCancel={endCurrentCall} />;
                }

                if (
                    direction === CALL_DIRECTION.INCOMING &&
                    (phase === CALL_PHASES.RINGING || phase === CALL_PHASES.REQUESTING_MEDIA)
                ) {
                    return (
                        <div className="global-call-overlay-container">
                            <IncomingCallModal />
                        </div>
                    );
                }

                return null;
            })()}
        </>
    );
};

export default CallOverlay;
