import { useSelector } from "react-redux";
import { useIncomingCall } from "../../hooks/useIncomingCall";
import { CALL_DIRECTION, CALL_PHASES, CALL_TYPES } from "../../webrtc/callConstants";

const IncomingCallModal = () => {
    const { call, direction, phase, error } = useSelector(
        (state) => state.call
    );
    const { acceptCall, rejectCall } = useIncomingCall();

    if (
        direction !== CALL_DIRECTION.INCOMING ||
        (phase !== CALL_PHASES.RINGING && phase !== CALL_PHASES.REQUESTING_MEDIA)
    ) {
        return null;
    }

    const caller = call?.caller;
    const callerName =
        caller?.display_name || caller?.phone_number || call?.from || "Unknown Caller";
    const isVideoCall = call?.callType === CALL_TYPES.VIDEO;

    const getInitial = (name) =>
        String(name || "U")
            .trim()
            .charAt(0)
            .toUpperCase();

    return (
        <div className="call-overlay">
            <div
                className="incoming-call-modal"
                role="dialog"
                aria-modal="true"
                aria-label={isVideoCall ? "Incoming video call" : "Incoming audio call"}
            >
                <div className="call-type-badge">
                    {isVideoCall ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                            <path d="M6.62 10.79a15.053 15.053 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.11-.21c1.12.45 2.33.69 3.58.69a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.5 21 3 13.5 3 3.5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.24 2.46.69 3.57a1 1 0 0 1-.21 1.11l-2.37 2.61z" />
                        </svg>
                    )}
                    <span>{isVideoCall ? "Incoming Video Call" : "Incoming Voice Call"}</span>
                </div>

                <div className="call-avatar">
                    {caller?.avatar_url ? (
                        <img src={caller.avatar_url} alt="" />
                    ) : (
                        <span>{getInitial(callerName)}</span>
                    )}
                </div>

                <h2 className="call-user-name">{callerName}</h2>
                {caller?.phone_number && caller?.display_name && caller.display_name !== caller.phone_number && (
                    <p className="call-user-number">{caller.phone_number}</p>
                )}

                <p className="call-status-text">
                    {getIncomingStatusText(phase, isVideoCall)}
                </p>

                {error && <div className="call-error">{error}</div>}

                <div className="incoming-call-actions">
                    <button
                        type="button"
                        className="call-btn-success"
                        onClick={acceptCall}
                        disabled={phase !== CALL_PHASES.RINGING}
                        title="Accept Call"
                    >
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                            <path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.12-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z" />
                        </svg>
                        <span>Accept</span>
                    </button>

                    <button
                        type="button"
                        className="call-btn-danger"
                        onClick={rejectCall}
                        title="Decline Call"
                    >
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                            <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
                        </svg>
                        <span>Decline</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

const getIncomingStatusText = (phase, isVideoCall) => {
    switch (phase) {
        case CALL_PHASES.REQUESTING_MEDIA:
            return isVideoCall
                ? "Accessing camera & microphone..."
                : "Accessing microphone...";
        case CALL_PHASES.CONNECTING:
            return "Connecting...";
        default:
            return "Incoming call...";
    }
};

export default IncomingCallModal;
