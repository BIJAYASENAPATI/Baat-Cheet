import {
    NavLink,
} from "react-router-dom";
import "./UserSidebar.css";

import {
    useAuth,
} from "../../hooks/useAuth";

import {
    useLogout,
} from "../../hooks/useLogout";

import FriendRequestBadge
    from "../../components/friends/FriendRequestBadge";

import NotificationBadge
    from "../../components/notifications/NotificationBadge";

import WarningBadge
    from "../../components/warnings/WarningBadge";


function UserSidebar({
    isOpen,
    onClose,
}) {

    const {
        user,
    } =
        useAuth();


    const {
        logout,
        isLoggingOut,
    } =
        useLogout();


    const getNavClass =
        ({
            isActive,
        }) => {

            return (
                isActive
                    ? "sidebar-link active"
                    : "sidebar-link"
            );
        };

    const getChatNavClass =
        ({
            isActive,
        }) => {
            const path = window.location.pathname;
            const isChatActive = isActive || path === "/chat" || path === "/chats" || path.startsWith("/chat/");
            return (
                isChatActive
                    ? "sidebar-link active"
                    : "sidebar-link"
            );
        };


    const handleLogout =
        async () => {

            onClose?.();

            await logout();
        };


    return (

        <>
            {
                isOpen && (

                    <button
                        type="button"
                        className="sidebar-overlay"
                        onClick={
                            onClose
                        }
                        aria-label="Close navigation"
                    />
                )
            }


            <aside
                className={
                    `app-sidebar ${
                        isOpen
                            ? "open"
                            : ""
                    }`
                }
            >

                <div className="sidebar-brand">
                    <div className="sidebar-brand-logo">
                        BC
                    </div>

                    <div className="sidebar-brand-info">
                        <div className="sidebar-brand-title-wrap">
                            <h2>Baat-Cheet</h2>
                        </div>
                        <span className="sidebar-brand-badge">
                            <span className="brand-dot-pulse"></span>
                            Messaging
                        </span>
                    </div>
                </div>





                <nav className="sidebar-nav">

                    <NavLink
                        to="/chats"
                        className={getChatNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">💬</span>
                        <span className="sidebar-link-text">Chats</span>
                    </NavLink>


                    <NavLink
                        to="/friends"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">👥</span>
                        <span className="sidebar-link-text">Friends</span>
                    </NavLink>


                    <NavLink
                        to="/friend-requests"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">🤝</span>
                        <span className="sidebar-link-text">Friend Requests</span>
                        <FriendRequestBadge />
                    </NavLink>


                    <NavLink
                        to="/notifications"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">🔔</span>
                        <span className="sidebar-link-text">Notifications</span>
                        <NotificationBadge />
                    </NavLink>


                    <NavLink
                        to="/warnings"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">⚠️</span>
                        <span className="sidebar-link-text">Warnings</span>
                        <WarningBadge />
                    </NavLink>


                    <NavLink
                        to="/blocked-users"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">🚫</span>
                        <span className="sidebar-link-text">Blocked Users</span>
                    </NavLink>


                    <NavLink
                        to="/reports"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">🚩</span>
                        <span className="sidebar-link-text">My Reports</span>
                    </NavLink>


                    <NavLink
                        to="/profile"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">👤</span>
                        <span className="sidebar-link-text">Profile</span>
                    </NavLink>


                    <NavLink
                        to="/settings"
                        className={getNavClass}
                        onClick={onClose}
                    >
                        <span className="sidebar-link-icon">⚙️</span>
                        <span className="sidebar-link-text">Settings</span>
                    </NavLink>

                </nav>


                <div className="sidebar-footer">

                    <button
                        type="button"
                        className="sidebar-logout"
                        onClick={
                            handleLogout
                        }
                        disabled={
                            isLoggingOut
                        }
                    >

                        <span>
                            ↪
                        </span>


                        {
                            isLoggingOut
                                ? "Logging out..."
                                : "Logout"
                        }

                    </button>

                </div>

            </aside>

        </>
    );
}


export default UserSidebar;
