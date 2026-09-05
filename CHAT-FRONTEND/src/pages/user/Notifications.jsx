import { useState, useMemo } from "react";
import { useSelector } from "react-redux";
import "./Notifications.css";
import {
    useGetNotificationsQuery,
    useMarkAllNotificationsReadMutation,
} from "../../api/notificationApi";
import { NOTIFICATION_TYPES } from "../../utils/notificationConstants";
import NotificationItem from "../../components/notifications/NotificationItem";
import { getApiErrorMessage } from "../../utils/errorHelpers";

function Notifications() {
    const [typeFilter, setTypeFilter] = useState("ALL");
    const isAuthenticated = useSelector(
        (state) => Boolean(state.auth?.isAuthenticated && state.auth?.accessToken)
    );

    const queryParams = useMemo(() => {
        return { limit: 50, offset: 0, unread: true };
    }, []);

    const {
        data: notificationsData = [],
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetNotificationsQuery(queryParams, {
        skip: !isAuthenticated,
        refetchOnMountOrArgChange: true,
    });

    const [markAllNotificationsRead, { isLoading: isMarkingAllRead }] =
        useMarkAllNotificationsReadMutation();

    const notifications = Array.isArray(notificationsData)
        ? notificationsData
        : [];

    const unreadCount = useMemo(() => {
        return notifications.filter((n) => !n.is_read).length;
    }, [notifications]);

    const filteredNotifications = useMemo(() => {
        let list = notifications.filter((n) => !n.is_read);

        if (typeFilter === "NEW_MESSAGE") {
            list = list.filter(
                (n) => n.type === NOTIFICATION_TYPES.NEW_MESSAGE
            );
        } else if (typeFilter === "CALL") {
            list = list.filter((n) =>
                [
                    NOTIFICATION_TYPES.INCOMING_CALL,
                    NOTIFICATION_TYPES.MISSED_CALL,
                    NOTIFICATION_TYPES.MEETING_INVITATION,
                ].includes(n.type)
            );
        } else if (typeFilter === "FRIEND") {
            list = list.filter((n) =>
                [
                    NOTIFICATION_TYPES.FRIEND_REQUEST,
                    NOTIFICATION_TYPES.FRIEND_REQUEST_ACCEPTED,
                ].includes(n.type)
            );
        } else if (typeFilter === "MODERATION") {
            list = list.filter((n) =>
                [
                    NOTIFICATION_TYPES.NEW_REPORT,
                    NOTIFICATION_TYPES.ACCOUNT_WARNING,
                    NOTIFICATION_TYPES.ACCOUNT_SUSPENDED,
                    NOTIFICATION_TYPES.ACCOUNT_BANNED,
                    NOTIFICATION_TYPES.ACCOUNT_RESTORED,
                ].includes(n.type)
            );
        }
        return list;
    }, [notifications, typeFilter]);

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsRead().unwrap();
        } catch (err) {
            // Handled silently
        }
    };

    if (isLoading) {
        return (
            <div className="notifications-page-container">
                <div className="notifications-page-state">
                    <div className="notifications-loader" />
                    <p>Loading notifications...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="notifications-page-container">
            {/* Top Header Bar */}
            <div className="notifications-header-bar">
                {/* Left: Notifications Title */}
                <div className="notifications-header-left">
                    <h1 className="notifications-title">Notifications</h1>
                </div>

                {/* Center: Description */}
                <div className="notifications-header-center">
                    <p className="notifications-subtitle">
                        Stay updated with unread messages, requests, and activity.
                    </p>
                </div>

                {/* Right: Mark All As Read */}
                <div className="notifications-header-right">
                    <button
                        type="button"
                        className="mark-all-read-btn"
                        onClick={handleMarkAllRead}
                        disabled={isMarkingAllRead || unreadCount === 0}
                    >
                        {isMarkingAllRead ? "Marking..." : "Mark all as read"}
                    </button>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="notifications-filters-bar">
                <div className="notifications-category-pills">
                    <button
                        type="button"
                        className={`category-pill ${typeFilter === "ALL" ? "active" : ""}`}
                        onClick={() => setTypeFilter("ALL")}
                    >
                        All
                    </button>
                    <button
                        type="button"
                        className={`category-pill ${typeFilter === "NEW_MESSAGE" ? "active" : ""}`}
                        onClick={() => setTypeFilter("NEW_MESSAGE")}
                    >
                        💬 Messages
                    </button>
                    <button
                        type="button"
                        className={`category-pill ${typeFilter === "CALL" ? "active" : ""}`}
                        onClick={() => setTypeFilter("CALL")}
                    >
                        📞 Calls
                    </button>
                    <button
                        type="button"
                        className={`category-pill ${typeFilter === "FRIEND" ? "active" : ""}`}
                        onClick={() => setTypeFilter("FRIEND")}
                    >
                        👥 Friends
                    </button>
                    <button
                        type="button"
                        className={`category-pill ${typeFilter === "MODERATION" ? "active" : ""}`}
                        onClick={() => setTypeFilter("MODERATION")}
                    >
                        ⚠️ Warnings
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="notifications-main-content">
                {isError && (
                    <div className="notifications-error-banner">
                        <span>
                            {getApiErrorMessage(error, "Failed to load notifications")}
                        </span>
                        <button type="button" onClick={() => refetch()}>
                            Retry
                        </button>
                    </div>
                )}

                {!isError && filteredNotifications.length === 0 && (
                    <div className="notifications-empty-state">
                        <span className="empty-icon" aria-hidden="true">🔔</span>
                        <h3>No unread notifications</h3>
                        <p>You're all caught up! No pending unread notifications.</p>
                    </div>
                )}

                {!isError && filteredNotifications.length > 0 && (
                    <div className="notifications-list">
                        {filteredNotifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                            />
                        ))}
                    </div>
                )}

                {isFetching && !isLoading && (
                    <div className="notifications-refreshing">Refreshing...</div>
                )}
            </div>
        </div>
    );
}

export default Notifications;
