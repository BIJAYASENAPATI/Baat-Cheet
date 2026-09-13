import {
    Link,
} from "react-router-dom";
import "./UserHeader.css";

import {
    useAuth,
} from "../../hooks/useAuth";

import NotificationBadge
    from "../../components/notifications/NotificationBadge";


function UserHeader({
    onMenuClick,
}) {
    const {
        user,
    } = useAuth();

    return (
        <header className="app-header">
            <div className="app-header-left">
                <button
                    type="button"
                    className="mobile-menu-button"
                    onClick={onMenuClick}
                    aria-label="Open navigation"
                >
                    ☰
                </button>

                <div className="header-brand-wrap">
                    <div className="header-brand-title-row">
                        <span className="header-brand-dot"></span>
                        <h1>Baat-Cheet</h1>
                    </div>
                    <p>Stay connected</p>
                </div>
            </div>

            <div className="app-header-actions">
                <Link
                    to="/notifications"
                    className="header-icon-button"
                    aria-label="Notifications"
                >
                    🔔
                    <NotificationBadge />
                </Link>

                <Link
                    to="/profile"
                    className="header-profile"
                    title={user?.display_name || user?.username || "View Profile"}
                    aria-label={user?.display_name || user?.username || "View Profile"}
                >
                    <div className="header-avatar">
                        {user?.avatar_url ? (
                            <img
                                src={user.avatar_url}
                                alt={user?.display_name || "Profile"}
                            />
                        ) : (
                            user?.display_name
                                ?.charAt(0)
                                ?.toUpperCase() || "U"
                        )}
                    </div>
                </Link>
            </div>
        </header>
    );
}

export default UserHeader;
