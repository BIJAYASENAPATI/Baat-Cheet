import { useNavigate } from "react-router-dom";
import { useMarkNotificationReadMutation } from "../../api/notificationApi";
import { NOTIFICATION_TYPES } from "../../utils/notificationConstants";
import { formatChatTimestamp } from "../../utils/dateHelpers";

const getNotificationIconDetails = (type) => {
    switch (type) {
        case NOTIFICATION_TYPES.NEW_MESSAGE:
            return { icon: "💬", className: "icon-message", label: "Message" };
        case NOTIFICATION_TYPES.INCOMING_CALL:
        case NOTIFICATION_TYPES.MISSED_CALL:
        case NOTIFICATION_TYPES.MEETING_INVITATION:
            return { icon: "📞", className: "icon-call", label: "Call" };
        case NOTIFICATION_TYPES.FRIEND_REQUEST:
        case NOTIFICATION_TYPES.FRIEND_REQUEST_ACCEPTED:
            return { icon: "🤝", className: "icon-friend", label: "Friend" };
        case NOTIFICATION_TYPES.NEW_REPORT:
        case NOTIFICATION_TYPES.REPORT_STATUS_UPDATED:
            return { icon: "📋", className: "icon-warning", label: "Report" };
        case NOTIFICATION_TYPES.ACCOUNT_WARNING:
            return { icon: "⚠️", className: "icon-warning", label: "Warning" };
        case NOTIFICATION_TYPES.ACCOUNT_SUSPENDED:
        case NOTIFICATION_TYPES.ACCOUNT_BANNED:
            return { icon: "🚫", className: "icon-danger", label: "Moderation" };
        case NOTIFICATION_TYPES.ACCOUNT_RESTORED:
            return { icon: "✅", className: "icon-success", label: "Account" };
        default:
            return { icon: "🔔", className: "icon-default", label: "Notification" };
    }
};

const NotificationItem = ({ notification }) => {
    const navigate = useNavigate();
    const [markNotificationRead, { isLoading: isMarkingRead }] =
        useMarkNotificationReadMutation();

    if (!notification) {
        return null;
    }

    const iconInfo = getNotificationIconDetails(notification.type);

    const handleCardClick = async (e) => {
        // Prevent trigger if clicking an inner action button
        if (e.target.closest(".notification-action-btn")) {
            return;
        }

        if (!notification.is_read) {
            try {
                await markNotificationRead(notification.id).unwrap();
            } catch (err) {
                // Silently ignore or handle
            }
        }

        // Navigate based on notification category & payload
        if (notification.chat_id) {
            navigate(`/chat?id=${notification.chat_id}`);
        } else if (
            notification.type === NOTIFICATION_TYPES.FRIEND_REQUEST
        ) {
            navigate("/friend-requests");
        } else if (
            notification.type === NOTIFICATION_TYPES.FRIEND_REQUEST_ACCEPTED
        ) {
            navigate("/friends");
        } else if (
            notification.type === NOTIFICATION_TYPES.ACCOUNT_WARNING ||
            notification.type === NOTIFICATION_TYPES.ACCOUNT_SUSPENDED
        ) {
            navigate("/warnings");
        } else if (
            notification.type === NOTIFICATION_TYPES.NEW_REPORT ||
            notification.type === NOTIFICATION_TYPES.REPORT_STATUS_UPDATED
        ) {
            navigate("/my-reports");
        }
    };

    const handleAction = async (actionType, e) => {
        e.stopPropagation();
        if (!notification.is_read) {
            try {
                await markNotificationRead(notification.id).unwrap();
            } catch (err) {
                // Ignore
            }
        }

        if (actionType === "open_chat" && notification.chat_id) {
            navigate(`/chat?id=${notification.chat_id}`);
        } else if (actionType === "friend_requests") {
            navigate("/friend-requests");
        } else if (actionType === "friends") {
            navigate("/friends");
        } else if (actionType === "warnings") {
            navigate("/warnings");
        } else if (actionType === "my_reports") {
            navigate("/my-reports");
        }
    };

    return (
        <div
            className={`notification-item ${
                notification.is_read ? "read" : "unread"
            } ${isMarkingRead ? "loading" : ""}`}
            onClick={handleCardClick}
            role="button"
            tabIndex={0}
            aria-label={`Notification: ${notification.body}`}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCardClick(e);
                }
            }}
        >
            <div className={`notification-icon-wrapper ${iconInfo.className}`}>
                <span className="notification-icon">{iconInfo.icon}</span>
            </div>

            <div className="notification-content">
                <div className="notification-header-row">
                    <span className={`notification-category-badge ${iconInfo.className}`}>
                        {iconInfo.label}
                    </span>
                    <span className="notification-time">
                        {formatChatTimestamp(notification.created_at)}
                    </span>
                </div>

                <p className="notification-body">{notification.body}</p>

                {/* Quick Interactive Actions */}
                <div className="notification-actions-footer">
                    {notification.chat_id && (
                        <button
                            type="button"
                            className="notification-action-btn primary"
                            onClick={(e) => handleAction("open_chat", e)}
                        >
                            💬 Open Chat
                        </button>
                    )}

                    {notification.type === NOTIFICATION_TYPES.FRIEND_REQUEST && (
                        <button
                            type="button"
                            className="notification-action-btn accent"
                            onClick={(e) => handleAction("friend_requests", e)}
                        >
                            🤝 Respond to Request
                        </button>
                    )}

                    {notification.type === NOTIFICATION_TYPES.FRIEND_REQUEST_ACCEPTED && (
                        <button
                            type="button"
                            className="notification-action-btn secondary"
                            onClick={(e) => handleAction("friends", e)}
                        >
                            👥 View Friends
                        </button>
                    )}

                    {(notification.type === NOTIFICATION_TYPES.ACCOUNT_WARNING ||
                        notification.type === NOTIFICATION_TYPES.ACCOUNT_SUSPENDED) && (
                        <button
                            type="button"
                            className="notification-action-btn danger"
                            onClick={(e) => handleAction("warnings", e)}
                        >
                            ⚠️ View Warnings
                        </button>
                    )}
                </div>
            </div>

            {!notification.is_read && (
                <div className="notification-unread-dot" title="Unread notification" />
            )}
        </div>
    );
};

export default NotificationItem;
