import { useState, useRef, useEffect } from "react";
import {
    Link,
} from "react-router-dom";
import "./UserHeader.css";

import {
    useAuth,
} from "../../hooks/useAuth";

import {
    useLogout,
} from "../../hooks/useLogout";

import NotificationBadge
    from "../../components/notifications/NotificationBadge";


function UserHeader({
    onMenuClick,
}) {
    const {
        user,
    } = useAuth();

    const {
        logout,
        isLoggingOut,
    } = useLogout();

    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        }

        if (isDropdownOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("touchstart", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [isDropdownOpen]);

    const handleLogout = async () => {
        setIsDropdownOpen(false);
        await logout();
    };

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

                <div className="header-profile-wrapper" ref={dropdownRef}>
                    <button
                        type="button"
                        className={`header-profile ${isDropdownOpen ? "open" : ""}`}
                        onClick={() => setIsDropdownOpen((prev) => !prev)}
                        title={user?.display_name || user?.username || "Profile Menu"}
                        aria-label="Profile menu"
                        aria-expanded={isDropdownOpen}
                        aria-haspopup="true"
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
                    </button>

                    {isDropdownOpen && (
                        <div className="header-profile-dropdown" role="menu">
                            <div className="header-dropdown-user">
                                <div className="header-dropdown-avatar">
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
                                <div className="header-dropdown-info">
                                    <div className="header-dropdown-name-row">
                                        <span className="header-dropdown-name">
                                            {user?.display_name || user?.username || "User"}
                                        </span>
                                        <span className="header-dropdown-badge">
                                            {user?.system_role || user?.role || "USER"}
                                        </span>
                                    </div>
                                    <span className="header-dropdown-sub">
                                        {user?.phone_number || user?.email || (user?.username ? `@${user.username}` : "")}
                                    </span>
                                    {user?.status_bio && (
                                        <span className="header-dropdown-bio" title={user.status_bio}>
                                            {user.status_bio}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="header-dropdown-divider" />

                            <Link
                                to="/profile"
                                className="header-dropdown-item"
                                role="menuitem"
                                onClick={() => setIsDropdownOpen(false)}
                            >
                                <span className="header-dropdown-icon">👤</span>
                                <span>My Profile</span>
                            </Link>

                            <Link
                                to="/settings"
                                className="header-dropdown-item"
                                role="menuitem"
                                onClick={() => setIsDropdownOpen(false)}
                            >
                                <span className="header-dropdown-icon">⚙️</span>
                                <span>Settings</span>
                            </Link>

                            <div className="header-dropdown-divider" />

                            <button
                                type="button"
                                className="header-dropdown-item logout"
                                role="menuitem"
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                            >
                                <span className="header-dropdown-icon">🚪</span>
                                <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

export default UserHeader;
