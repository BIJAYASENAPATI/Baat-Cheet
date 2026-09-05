import { useState, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import UserSidebar from "./UserSidebar";
import UserHeader from "./UserHeader";
import { getSocket } from "../../socket/socketClient";
import { useAuth } from "../../hooks/useAuth";
import { logoutLocal } from "../../store/slices/authSlice";
import { USER_ROLES } from "../../utils/constants";

function UserLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [maintenanceAlert, setMaintenanceAlert] = useState(null);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { role } = useAuth();

    const openSidebar = () => setSidebarOpen(true);
    const closeSidebar = () => setSidebarOpen(false);

    useEffect(() => {
        const socket = getSocket();
        if (!socket) return;

        const handleMaintenanceAlert = (data) => {
            if (data?.maintenance_mode && role !== USER_ROLES.SYSTEM_ADMIN) {
                const msg = data?.message || "System maintenance mode has been enabled by the administrator.";
                setMaintenanceAlert(msg);

                // Show alert message then automatically log out after 2.5 seconds
                setTimeout(() => {
                    dispatch(logoutLocal());
                    navigate("/login", {
                        replace: true,
                        state: { message: "System entered maintenance mode. You have been automatically logged out." },
                    });
                }, 2500);
            }
        };

        socket.on("maintenanceModeAlert", handleMaintenanceAlert);
        return () => {
            socket.off("maintenanceModeAlert", handleMaintenanceAlert);
        };
    }, [dispatch, navigate, role]);

    return (
        <div className="app-layout">
            {maintenanceAlert && (
                <div
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        zIndex: 9999,
                        background: "#ea580c",
                        color: "#ffffff",
                        padding: "12px 20px",
                        textAlign: "center",
                        fontWeight: "600",
                        fontSize: "0.95rem",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "10px",
                    }}
                >
                    <span>🛠️</span>
                    <span>{maintenanceAlert} Logging out in a moment...</span>
                </div>
            )}

            <UserSidebar isOpen={sidebarOpen} onClose={closeSidebar} />

            <div className="app-layout-main">
                <UserHeader onMenuClick={openSidebar} />
                <main className="app-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

export default UserLayout;
