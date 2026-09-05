import {
    NavLink,
} from "react-router-dom";

import {
    useAuth,
} from "../../hooks/useAuth";

import {
    useLogout,
} from "../../hooks/useLogout";


function AdminSidebar({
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
                    `app-sidebar admin-sidebar ${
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


                    <div>

                        <h2>
                            Baat-Cheet
                        </h2>

                        <p>
                            Administration
                        </p>

                    </div>

                </div>


                <div className="sidebar-user">

                    <div className="sidebar-avatar">

                        {
                            user?.display_name
                                ?.charAt(0)
                                ?.toUpperCase() ||
                            "A"
                        }

                    </div>


                    <div className="sidebar-user-info">

                        <strong>

                            {
                                user?.display_name ||
                                user?.username ||
                                "Administrator"
                            }

                        </strong>


                        <span>
                            SYSTEM_ADMIN
                        </span>

                    </div>

                </div>


                <nav className="sidebar-nav">

                    <NavLink
                        to="/admin/dashboard"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        📊 Dashboard
                    </NavLink>


                    <NavLink
                        to="/admin/users"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        👥 Users
                    </NavLink>


                    <NavLink
                        to="/admin/reports"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        🚩 Reports
                    </NavLink>


                    <NavLink
                        to="/admin/moderation"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        🛡 Moderation
                    </NavLink>


                    <NavLink
                        to="/admin/audit-logs"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        📋 Audit Logs
                    </NavLink>


                    <NavLink
                        to="/admin/settings"
                        className={
                            getNavClass
                        }
                        onClick={
                            onClose
                        }
                    >
                        ⚙️ Settings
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


export default AdminSidebar;
