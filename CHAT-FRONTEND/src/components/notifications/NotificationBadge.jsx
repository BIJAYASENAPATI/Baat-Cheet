import { useSelector } from "react-redux";
import { useGetNotificationsQuery } from "../../api/notificationApi";

const NotificationBadge = () => {
    const isAuthenticated = useSelector(
        (state) => Boolean(state.auth?.isAuthenticated && state.auth?.accessToken)
    );

    const { data: notifications = [], isLoading } = useGetNotificationsQuery(
        {
            unread: true,
            limit: 100,
            offset: 0,
        },
        {
            skip: !isAuthenticated,
            refetchOnMountOrArgChange: true,
        }
    );

    if (isLoading || !Array.isArray(notifications)) {
        return null;
    }

    const unreadCount = notifications.length;

    if (unreadCount === 0) {
        return null;
    }

    const displayCount = unreadCount >= 100 ? "99+" : unreadCount;

    return (
        <span
            className="notification-badge"
            aria-label={
                unreadCount >= 100
                    ? "99 or more unread notifications"
                    : `${unreadCount} unread ${
                          unreadCount === 1 ? "notification" : "notifications"
                      }`
            }
        >
            {displayCount}
        </span>
    );
};

export default NotificationBadge;
