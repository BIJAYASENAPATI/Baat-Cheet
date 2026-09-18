import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import "../user/UserHeader.css";
import { useAuth } from "../../hooks/useAuth";
import { useLogout } from "../../hooks/useLogout";
import { useGetAdminReportsQuery } from "../../api/reportApi";

function AdminHeader({ onMenuClick }) {
    const { user } = useAuth();
    const { logout, isLoggingOut } = useLogout();

    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    const { data: pendingReportsData } = useGetAdminReportsQuery(
        { status: "PENDING", limit: 100, offset: 0 },
        { refetchOnMountOrArgChange: true }
    );
    const pendingReports = Array.isArray(pendingReportsData)
        ? pendingReportsData
        : pendingReportsData?.reports || [];
    const pendingCount = pendingReports.length;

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
                        <h1>Administration</h1>
                    </div>
                    <p>Manage Baat-Cheet</p>
                </div>
            </div>

            <div className="app-header-actions">
                <Link
                    to="/admin/reports"
                    className="header-icon-button"
                    aria-label="Reports & Moderation"
                    title={
                        pendingCount > 0
                            ? `${pendingCount} pending reports`
                            : "Moderation Reports"
                    }
                >
                    🔔
                    {pendingCount > 0 && (
                        <span className="notification-badge">
                            {pendingCount >= 100 ? "99+" : pendingCount}
                        </span>
                    )}
                </Link>

                <div className="header-profile-wrapper" ref={dropdownRef}>
                    <button
                        type="button"
                        className={`header-profile ${isDropdownOpen ? "open" : ""}`}
                        onClick={() => setIsDropdownOpen((prev) => !prev)}
                        title={user?.display_name || user?.username || "Admin Menu"}
                        aria-label="Admin menu"
                        aria-expanded={isDropdownOpen}
                        aria-haspopup="true"
                    >
                        <div className="header-avatar">
                            {user?.avatar_url ? (
                                <img
                                    src={user.avatar_url}
                                    alt={user?.display_name || "Admin"}
                                />
                            ) : (
                                user?.display_name
                                    ?.charAt(0)
                                    ?.toUpperCase() || "A"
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
                                            alt={user?.display_name || "Admin"}
                                        />
                                    ) : (
                                        user?.display_name
                                            ?.charAt(0)
                                            ?.toUpperCase() || "A"
                                    )}
                                </div>
                                <div className="header-dropdown-info">
                                    <span className="header-dropdown-name">
                                        {user?.display_name || user?.username || "Administrator"}
                                    </span>
                                    <span
                                        style={{
                                            fontSize: "0.68rem",
                                            fontWeight: 700,
                                            color: "#2563eb",
                                            letterSpacing: "0.03em",
                                            marginTop: "2px",
                                            display: "block",
                                        }}
                                    >
                                        SYSTEM_ADMIN
                                    </span>
                                </div>
                            </div>

                            <div className="header-dropdown-divider" />

                            <Link
                                to="/admin/dashboard"
                                className="header-dropdown-item"
                                role="menuitem"
                                onClick={() => setIsDropdownOpen(false)}
                            >
                                <span className="header-dropdown-icon">📊</span>
                                <span>Dashboard</span>
                            </Link>

                            <Link
                                to="/admin/users"
                                className="header-dropdown-item"
                                role="menuitem"
                                onClick={() => setIsDropdownOpen(false)}
                            >
                                <span className="header-dropdown-icon">👥</span>
                                <span>Users</span>
                            </Link>

                            <Link
                                to="/admin/reports"
                                className="header-dropdown-item"
                                role="menuitem"
                                onClick={() => setIsDropdownOpen(false)}
                            >
                                <span className="header-dropdown-icon">🚩</span>
                                <span>Reports</span>
                            </Link>

                            <Link
                                to="/admin/settings"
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

export default AdminHeader;
