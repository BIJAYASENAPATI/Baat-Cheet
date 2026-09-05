import { Link } from "react-router-dom";
import { useGetAdminUsersQuery } from "../../api/userApi";
import { useGetAdminReportsQuery } from "../../api/reportApi";

function Dashboard() {
    const {
        data: usersData,
        isLoading: usersLoading,
        isError: usersError,
    } = useGetAdminUsersQuery({ limit: 50, offset: 0 });

    const {
        data: pendingReportsData,
        isLoading: pendingLoading,
    } = useGetAdminReportsQuery({ status: "PENDING", limit: 50, offset: 0 });

    const {
        data: underReviewReportsData,
        isLoading: underReviewLoading,
    } = useGetAdminReportsQuery({ status: "UNDER_REVIEW", limit: 50, offset: 0 });

    const {
        data: resolvedReportsData,
    } = useGetAdminReportsQuery({ status: "RESOLVED", limit: 50, offset: 0 });

    const {
        data: dismissedReportsData,
    } = useGetAdminReportsQuery({ status: "DISMISSED", limit: 50, offset: 0 });

    const users = Array.isArray(usersData) ? usersData : (usersData?.users || []);
    const pendingReports = Array.isArray(pendingReportsData) ? pendingReportsData : (pendingReportsData?.reports || []);
    const underReviewReports = Array.isArray(underReviewReportsData) ? underReviewReportsData : (underReviewReportsData?.reports || []);
    const resolvedReports = Array.isArray(resolvedReportsData) ? resolvedReportsData : (resolvedReportsData?.reports || []);
    const dismissedReports = Array.isArray(dismissedReportsData) ? dismissedReportsData : (dismissedReportsData?.reports || []);

    const activeUsersCount = users.filter((u) => u.account_status === "ACTIVE" || !u.account_status).length;
    const suspendedUsersCount = users.filter((u) => u.account_status === "SUSPENDED").length;
    const bannedUsersCount = users.filter((u) => u.account_status === "BANNED").length;

    return (
        <div className="admin-page-wrapper">
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">Admin Dashboard</h1>
                    <p className="admin-page-desc">
                        System overview, user status metrics, and pending moderation queue.
                    </p>
                </div>
                <div className="admin-header-actions">
                    <Link to="/admin/reports" className="admin-btn primary">
                        Review Reports ({pendingReports.length})
                    </Link>
                </div>
            </div>

            {/* Metrics Overview */}
            <div className="admin-stats-grid">
                <div className="admin-stat-card">
                    <span className="stat-label">Fetched Users (Sample Page)</span>
                    <span className="stat-value">{usersLoading ? "..." : users.length}</span>
                    <span className="stat-sub">
                        Active: {activeUsersCount} | Suspended: {suspendedUsersCount} | Banned: {bannedUsersCount}
                    </span>
                </div>

                <div className="admin-stat-card warning">
                    <span className="stat-label">Pending Reports</span>
                    <span className="stat-value">{pendingLoading ? "..." : pendingReports.length}</span>
                    <span className="stat-sub">Action required by administrator</span>
                </div>

                <div className="admin-stat-card info">
                    <span className="stat-label">Under Review</span>
                    <span className="stat-value">{underReviewLoading ? "..." : underReviewReports.length}</span>
                    <span className="stat-sub">Investigations in progress</span>
                </div>

                <div className="admin-stat-card success">
                    <span className="stat-label">Resolved / Dismissed</span>
                    <span className="stat-value">
                        {resolvedReports.length + dismissedReports.length}
                    </span>
                    <span className="stat-sub">
                        {resolvedReports.length} Resolved · {dismissedReports.length} Dismissed
                    </span>
                </div>
            </div>

            <div className="admin-dashboard-grid">
                {/* Pending Reports Queue */}
                <div className="admin-card">
                    <div className="admin-card-header">
                        <h3>Pending Reports Queue</h3>
                        <Link to="/admin/reports" className="admin-link-btn">
                            View All Reports →
                        </Link>
                    </div>
                    <div className="admin-card-body">
                        {pendingLoading ? (
                            <p className="admin-loading-text">Loading reports...</p>
                        ) : pendingReports.length === 0 ? (
                            <div className="admin-empty-state">
                                <p>No pending reports. All clear!</p>
                            </div>
                        ) : (
                            <div className="admin-table-wrapper">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>No.</th>
                                            <th>Reporter</th>
                                            <th>Reported User</th>
                                            <th>Reason</th>
                                            <th>Date</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pendingReports.slice(0, 5).map((report, index) => {
                                            const reporterName =
                                                report.reporter?.display_name ||
                                                report.reporter?.phone_number ||
                                                report.reporter_id ||
                                                "Unknown";

                                            const reportedName =
                                                report.reportedUser?.display_name ||
                                                report.reportedUser?.phone_number ||
                                                report.reported_user_id ||
                                                "Unknown";

                                            const reportNumber = pendingReports.length - index;

                                            return (
                                                <tr key={report.id}>
                                                    <td>{reportNumber}</td>
                                                    <td>{reporterName}</td>
                                                    <td>
                                                        <strong>{reportedName}</strong>
                                                    </td>
                                                    <td>
                                                        <span className="badge warning">
                                                            {report.reason ? String(report.reason).replace(/_/g, " ") : "N/A"}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {new Date(report.created_at || Date.now()).toLocaleDateString()}
                                                    </td>
                                                    <td>
                                                        <Link
                                                            to="/admin/reports"
                                                            className="admin-table-btn"
                                                        >
                                                            Review
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent Users List */}
                <div className="admin-card">
                    <div className="admin-card-header">
                        <h3>Recent Registered Users (Page 1)</h3>
                        <Link to="/admin/users" className="admin-link-btn">
                            Manage Users →
                        </Link>
                    </div>
                    <div className="admin-card-body">
                        {usersLoading ? (
                            <p className="admin-loading-text">Loading users...</p>
                        ) : usersError ? (
                            <p className="admin-error-text">Failed to load user directory.</p>
                        ) : users.length === 0 ? (
                            <p className="admin-empty-state">No users found.</p>
                        ) : (
                            <div className="admin-user-mini-list">
                                {users.slice(0, 6).map((u) => (
                                    <div key={u.phone_number} className="admin-user-mini-item">
                                        <div className="user-avatar-circle">
                                            {u.avatar_url ? (
                                                <img src={u.avatar_url} alt={u.display_name} />
                                            ) : (
                                                u.display_name?.charAt(0).toUpperCase() || "U"
                                            )}
                                        </div>
                                        <div className="user-mini-details">
                                            <strong>{u.display_name}</strong>
                                            <span>{u.phone_number}</span>
                                        </div>
                                        <div className="user-mini-badges">
                                            <span
                                                className={`badge ${
                                                    u.account_status === "BANNED"
                                                        ? "danger"
                                                        : u.account_status === "SUSPENDED"
                                                        ? "warning"
                                                        : "success"
                                                }`}
                                            >
                                                {u.account_status || "ACTIVE"}
                                            </span>
                                            {u.system_role === "SYSTEM_ADMIN" && (
                                                <span className="badge primary">ADMIN</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;
