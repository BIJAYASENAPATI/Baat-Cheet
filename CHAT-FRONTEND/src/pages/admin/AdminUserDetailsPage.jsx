import { useParams, useNavigate } from "react-router-dom";
import { useGetAdminUserQuery } from "../../api/userApi";
import { useAuth } from "../../hooks/useAuth";
import AccountStatusBadge from "../../components/admin/AccountStatusBadge";
import RoleBadge from "../../components/admin/RoleBadge";
import PresenceBadge from "../../components/admin/PresenceBadge";
import UserModerationPanel from "../../components/admin/UserModerationPanel";

function AdminUserDetailsPage() {
    const { userId } = useParams();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();

    const {
        data: targetUser,
        isLoading,
        error,
    } = useGetAdminUserQuery(userId);

    if (isLoading) {
        return (
            <div className="admin-page-wrapper">
                <div className="admin-loading-text">Loading user profile details...</div>
            </div>
        );
    }

    if (error || !targetUser) {
        return (
            <div className="admin-page-wrapper">
                <div className="admin-error-text">
                    User details could not be loaded. (User may not exist or phone number is invalid).
                </div>
                <button
                    type="button"
                    className="admin-btn secondary"
                    onClick={() => navigate("/admin/users")}
                    style={{ marginTop: "16px", alignSelf: "flex-start" }}
                >
                    ← Back to Users
                </button>
            </div>
        );
    }

    const isSystemAdmin = targetUser.system_role === "SYSTEM_ADMIN";
    const isSelf = targetUser.phone_number === currentUser?.phone_number;
    const canModerate = !isSystemAdmin && !isSelf;

    return (
        <div className="admin-page-wrapper">
            <div className="admin-page-header">
                <div>
                    <button
                        type="button"
                        className="admin-btn secondary"
                        onClick={() => navigate("/admin/users")}
                        style={{ marginBottom: "12px" }}
                    >
                        ← Back to User List
                    </button>
                    <h1 className="admin-page-title">User Inspector</h1>
                    <p className="admin-page-desc">
                        Detailed account profile and moderation history for {targetUser.display_name}.
                    </p>
                </div>
            </div>

            <div className="admin-card">
                <div className="admin-card-header">
                    <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                        <div className="user-avatar-circle" style={{ width: "60px", height: "60px", fontSize: "24px" }}>
                            {targetUser.avatar_url ? (
                                <img src={targetUser.avatar_url} alt={targetUser.display_name} />
                            ) : (
                                targetUser.display_name?.charAt(0)?.toUpperCase() || "U"
                            )}
                        </div>
                        <div>
                            <h2 style={{ margin: "0 0 6px 0", fontSize: "20px" }}>{targetUser.display_name}</h2>
                            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                <RoleBadge role={targetUser.system_role} />
                                <AccountStatusBadge status={targetUser.account_status} />
                                <PresenceBadge isOnline={targetUser.is_online} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="admin-card-body">
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "20px" }}>
                        <div className="form-group">
                            <span className="form-label">Phone Number (User ID)</span>
                            <div className="form-input disabled">{targetUser.phone_number}</div>
                        </div>

                        <div className="form-group">
                            <span className="form-label">Email Address</span>
                            <div className="form-input disabled">{targetUser.email || "Not provided"}</div>
                        </div>

                        <div className="form-group">
                            <span className="form-label">Email Verification</span>
                            <div className="form-input disabled">
                                {targetUser.email_verified ? "Verified ✅" : "Unverified ❌"}
                            </div>
                        </div>

                        <div className="form-group">
                            <span className="form-label">Presence & Activity</span>
                            <div className="form-input disabled">
                                {targetUser.is_online
                                    ? "Online now"
                                    : targetUser.last_seen
                                    ? new Date(targetUser.last_seen).toLocaleString()
                                    : "No activity recorded"}
                            </div>
                        </div>

                        <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                            <span className="form-label">About / Status Bio</span>
                            <div className="form-input disabled">{targetUser.status_bio || "No status bio set."}</div>
                        </div>
                    </div>

                    {/* Moderation Status Section */}
                    {targetUser.account_status !== "ACTIVE" && (
                        <div className="privacy-info-box" style={{ marginTop: "24px", borderColor: "rgba(239, 68, 68, 0.4)", background: "rgba(239, 68, 68, 0.08)" }}>
                            <h4 style={{ color: "#fca5a5" }}>Account Moderation Applied</h4>
                            <p style={{ margin: "4px 0" }}>
                                <strong>Status:</strong> {targetUser.account_status}
                            </p>
                            {targetUser.moderation_reason && (
                                <p style={{ margin: "4px 0" }}>
                                    <strong>Reason:</strong> {targetUser.moderation_reason}
                                </p>
                            )}
                            {targetUser.moderated_by && (
                                <p style={{ margin: "4px 0" }}>
                                    <strong>Moderated By:</strong> {targetUser.moderated_by}
                                </p>
                            )}
                            {targetUser.suspended_until && (
                                <p style={{ margin: "4px 0" }}>
                                    <strong>Suspended Until:</strong> {new Date(targetUser.suspended_until).toLocaleString()}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Moderation Controls Panel */}
                    <UserModerationPanel user={targetUser} />
                </div>
            </div>
        </div>
    );
}

export default AdminUserDetailsPage;
