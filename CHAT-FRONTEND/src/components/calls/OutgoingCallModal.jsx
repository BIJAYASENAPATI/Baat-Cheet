import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { CALL_DIRECTION, CALL_PHASES, CALL_TYPES } from "../../webrtc/callConstants";
import { setMinimizedCall } from "../../store/slices/callSlice";
import { useAudioCallControls } from "../../hooks/useAudioCallControls";

const OutgoingCallModal = ({ onCancel }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { call, direction, phase, error } = useSelector(
        (state) => state.call
    );
    const { isMicEnabled, isSpeakerEnabled, toggleMic, toggleSpeaker } = useAudioCallControls();

    if (direction !== CALL_DIRECTION.OUTGOING) {
        return null;
    }

    if (phase === CALL_PHASES.IDLE) {
        return null;
    }

    const recipient = call?.recipient;
    const isVideo = call?.callType === CALL_TYPES.VIDEO;
    const recipientName = recipient?.display_name || recipient?.phone_number || "User";

    const getInitial = (name) =>
        String(name || "U")
            .trim()
            .charAt(0)
            .toUpperCase();

    const handleMinimize = () => {
        dispatch(setMinimizedCall(true));
    };

    const handleMoreClick = () => {
        if (call?.chatId) {
            navigate(`/chat?id=${call.chatId}`);
        }
        dispatch(setMinimizedCall(true));
    };

    return (
        <div className="whatsapp-call-screen">
            {/* Top Bar */}
            <div className="whatsapp-call-header">
                <button
                    type="button"
                    className="whatsapp-icon-btn"
                    onClick={handleMinimize}
                    title="Minimize Call"
                >
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                    </svg>
                </button>

                <div className="whatsapp-header-center">
                    <h2 className="whatsapp-peer-name">{recipientName}</h2>
                    {recipient?.phone_number && recipientName !== recipient.phone_number && (
                        <p className="whatsapp-peer-number">{recipient.phone_number}</p>
                    )}
                    <p className={`whatsapp-call-subtitle ${phase === CALL_PHASES.FAILED ? "status-failed" : ""}`}>
                        {getOutgoingStatusText(phase, isVideo, error)}
                    </p>
                </div>

                <button
                    type="button"
                    className="whatsapp-icon-btn"
                    title="Add Participant"
                >
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                    </svg>
                </button>
            </div>

            {/* Center Avatar */}
            <div className="whatsapp-call-body">
                <div className="whatsapp-main-avatar">
                    {recipient?.avatar_url ? (
                        <img src={recipient.avatar_url} alt={recipientName} />
                    ) : (
                        <span>{getInitial(recipientName)}</span>
                    )}
                </div>
            </div>

            {/* Bottom Controls Sheet (Single Row of 4 Buttons: Mute, Speaker, More, End) */}
            <div className="whatsapp-controls-sheet">
                <div className="whatsapp-controls-grid single-row-grid">
                    {/* Col 1: Mute */}
                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className={`whatsapp-grid-btn ${!isMicEnabled ? "active-red" : ""}`}
                            onClick={toggleMic}
                            title={isMicEnabled ? "Mute Microphone" : "Unmute Microphone"}
                        >
                            {isMicEnabled ? (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.27-1.48.42-2.31.42-3.01 0-5.45-2.22-5.45-5H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c1.37-.2 2.62-.84 3.6-1.75l3.13 3.13L21 17.83 4.27 3z" />
                                </svg>
                            )}
                        </button>
                        <span>{isMicEnabled ? "Mute" : "Unmute"}</span>
                    </div>

                    {/* Col 2: Speaker */}
                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className={`whatsapp-grid-btn ${isSpeakerEnabled ? "active-speaker" : ""}`}
                            onClick={toggleSpeaker}
                            title={isSpeakerEnabled ? "Speaker ON (Loudspeaker Active)" : "Speaker OFF (Normal Volume)"}
                        >
                            {isSpeakerEnabled ? (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                                </svg>
                            )}
                        </button>
                        <span>{isSpeakerEnabled ? "Speaker" : "Speaker Off"}</span>
                    </div>

                    {/* Col 3: More */}
                    <div className="whatsapp-control-item">
                        <button type="button" className="whatsapp-grid-btn" onClick={handleMoreClick} title="Open Chat">
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                <path d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                            </svg>
                        </button>
                        <span>More</span>
                    </div>

                    {/* Col 4: End */}
                    <div className="whatsapp-control-item">
                        <button type="button" className="whatsapp-grid-btn end-call-btn" onClick={onCancel} title="End Call">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
                            </svg>
                        </button>
                        <span>End</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

const getOutgoingStatusText = (phase, isVideo, error) => {
    if (phase === CALL_PHASES.FAILED && error) {
        return error;
    }
    switch (phase) {
        case CALL_PHASES.REQUESTING_MEDIA:
            return isVideo
                ? "Accessing camera & microphone..."
                : "Accessing microphone...";
        case CALL_PHASES.CALLING:
            return "Calling...";
        case CALL_PHASES.RINGING:
            return "Ringing...";
        case CALL_PHASES.CONNECTING:
            return "Connecting...";
        case CALL_PHASES.ENDING:
            return "Ending call...";
        case CALL_PHASES.ENDED:
            return "Call ended";
        case CALL_PHASES.FAILED:
            return error || "Call failed";
        default:
            return "Calling...";
    }
};

export default OutgoingCallModal;
