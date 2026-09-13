import {
    Navigate,
    Route,
    Routes,
} from "react-router-dom";

// Public Pages
import Signup from "../pages/auth/Signup";
import Login from "../pages/auth/Login";
import VerifyEmail from "../pages/auth/VerifyEmail";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";

// Layouts
import UserLayout from "../layouts/user/UserLayout";
import AdminLayout from "../layouts/admin/AdminLayout";

// User Pages
import Chat from "../pages/chat/Chat";
import Friends from "../pages/user/Friends";
import FriendRequests from "../pages/user/FriendRequests";
import Notifications from "../pages/user/Notifications";
import Warnings from "../pages/user/Warnings";
import BlockedUsers from "../pages/user/BlockedUsers";
import UserProfile from "../pages/user/UserProfile";
import Profile from "../pages/user/Profile";
import Settings from "../pages/user/Settings";
import MyReports from "../pages/user/MyReports";
import SuspendedAccount from "../pages/user/SuspendedAccount";
import BannedAccount from "../pages/user/BannedAccount";

// Admin Pages
import Dashboard from "../pages/admin/Dashboard";
import AdminUsers from "../pages/admin/Users";
import AdminUserDetailsPage from "../pages/admin/AdminUserDetailsPage";
import AdminReports from "../pages/admin/Reports";
import AdminModeration from "../pages/admin/Moderation";
import AdminAuditLogs from "../pages/admin/AuditLogs";
import AdminSettings from "../pages/admin/Settings";

// Route Guards
import ProtectedRoute from "../routes/ProtectedRoute";
import AuthenticatedRoute from "../routes/AuthenticatedRoute";
import AdminRoute from "../routes/AdminRoute";
import PublicRoute from "../routes/PublicRoute";
import RoleRedirect from "../routes/RoleRedirect";
import ModerationRoute from "../routes/ModerationRoute";
import RestrictionRoute from "../routes/RestrictionRoute";


function AppRouter() {

    return (
        <Routes>

            {/* ====================================================
                ROOT
            ==================================================== */}

            <Route
                path="/"
                element={
                    <RoleRedirect />
                }
            />


            {/* ====================================================
                PUBLIC AUTH ROUTES
            ==================================================== */}

            <Route
                path="/login"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />

            <Route
                path="/signup"
                element={
                    <PublicRoute>
                        <Signup />
                    </PublicRoute>
                }
            />

            <Route
                path="/verify-email"
                element={
                    <PublicRoute>
                        <VerifyEmail />
                    </PublicRoute>
                }
            />

            <Route
                path="/forgot-password"
                element={
                    <PublicRoute>
                        <ForgotPassword />
                    </PublicRoute>
                }
            />

            <Route
                path="/reset-password"
                element={
                    <PublicRoute>
                        <ResetPassword />
                    </PublicRoute>
                }
            />


            {/* ====================================================
                PROTECTED USER ROUTES (NESTED LAYOUT)
            ==================================================== */}

            <Route
                element={
                    <ProtectedRoute>
                        <ModerationRoute>
                            <UserLayout />
                        </ModerationRoute>
                    </ProtectedRoute>
                }
            >
                <Route path="/chats" element={<Chat />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="/chat/:chatId" element={<Chat />} />
                <Route path="/friends" element={<Friends />} />
                <Route path="/friend-requests" element={<FriendRequests />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/warnings" element={<Warnings />} />
                <Route path="/blocked-users" element={<BlockedUsers />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/users/:phoneNumber" element={<UserProfile />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/reports" element={<MyReports />} />
            </Route>


            {/* ====================================================
                RESTRICTION PAGES (STANDALONE / ROLE-NEUTRAL AUTH)
            ==================================================== */}

            <Route
                path="/account-suspended"
                element={
                    <AuthenticatedRoute>
                        <RestrictionRoute type="SUSPENDED">
                            <SuspendedAccount />
                        </RestrictionRoute>
                    </AuthenticatedRoute>
                }
            />

            <Route
                path="/account-banned"
                element={
                    <AuthenticatedRoute>
                        <RestrictionRoute type="BANNED">
                            <BannedAccount />
                        </RestrictionRoute>
                    </AuthenticatedRoute>
                }
            />


            {/* ====================================================
                PROTECTED ADMIN ROUTES (NESTED LAYOUT)
            ==================================================== */}

            <Route
                element={
                    <AdminRoute>
                        <ModerationRoute>
                            <AdminLayout />
                        </ModerationRoute>
                    </AdminRoute>
                }
            >
                <Route path="/admin/dashboard" element={<Dashboard />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/users/:userId" element={<AdminUserDetailsPage />} />
                <Route path="/admin/reports" element={<AdminReports />} />
                <Route path="/admin/moderation" element={<AdminModeration />} />
                <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
                <Route path="/admin/settings" element={<AdminSettings />} />
            </Route>


            {/* ====================================================
                NOT FOUND
            ==================================================== */}

            <Route
                path="*"
                element={
                    <Navigate
                        to="/"
                        replace
                    />
                }
            />

        </Routes>
    );
}


export default AppRouter;
