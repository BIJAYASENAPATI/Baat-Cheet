import { useDispatch, useSelector } from "react-redux";
import { useGroupCall } from "../../hooks/useGroupCall";
import { dismissIncomingGroupCall } from "../../store/slices/groupCallSlice";

const IncomingGroupCallModal = () => {
    const dispatch = useDispatch();
    const incomingGroupCall = useSelector(
        (state) => state.groupCall.incomingGroupCall
    );
    const { startOrJoinGroupCall } = useGroupCall();

    if (!incomingGroupCall) {
        return null;
    }

    const { chat_id, call_type, initiator_name } = incomingGroupCall;
    const isVideo = call_type === "VIDEO";

    const handleJoin = () => {
        dispatch(dismissIncomingGroupCall());
        startOrJoinGroupCall({
            chatId: chat_id,
            video: isVideo,
        });
    };

    const handleDecline = () => {
        dispatch(dismissIncomingGroupCall());
    };

    return (
        <div className="call-overlay">
            <div
                className="incoming-call-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Incoming group call"
            >
                <div className="call-type-badge">
                    <span>
                        {isVideo
                            ? "👥 Incoming Group Video Call"
                            : "📞 Incoming Group Voice Call"}
                    </span>
                </div>

                <div className="call-avatar group-avatar-badge">
                    <span>👥</span>
                </div>

                <h2>{initiator_name || "Group Member"}</h2>
                <p className="call-status-text">
                    Started a group {isVideo ? "video" : "voice"} call
                </p>

                <div className="incoming-call-actions">
                    <button
                        type="button"
                        className="call-btn-success"
                        onClick={handleJoin}
                    >
                        Join Call
                    </button>

                    <button
                        type="button"
                        className="call-btn-danger"
                        onClick={handleDecline}
                    >
                        Decline
                    </button>
                </div>
            </div>
        </div>
    );
};

export default IncomingGroupCallModal;
