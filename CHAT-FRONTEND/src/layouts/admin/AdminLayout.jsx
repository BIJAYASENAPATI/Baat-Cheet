import {
    useState,
} from "react";

import {
    Outlet,
} from "react-router-dom";

import AdminSidebar
    from "./AdminSidebar";

import AdminHeader
    from "./AdminHeader";

import "./Admin.css";


function AdminLayout() {

    const [
        sidebarOpen,
        setSidebarOpen,
    ] =
        useState(false);


    return (

        <div className="app-layout admin-layout">

            <AdminSidebar
                isOpen={
                    sidebarOpen
                }
                onClose={
                    () =>
                        setSidebarOpen(false)
                }
            />


            <div className="app-layout-main">

                <AdminHeader
                    onMenuClick={
                        () =>
                            setSidebarOpen(true)
                    }
                />


                <main className="app-content">

                    <Outlet />

                </main>

            </div>

        </div>
    );
}


export default AdminLayout;
