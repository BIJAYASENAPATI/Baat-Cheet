import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGetAdminAuditLogsQuery } from "../../api/adminAuditLogApi";
import { formatChatTimestamp } from "../../utils/dateHelpers";

const AUDIT_ACTIONS = [
    "WARNING_ISSUED",
    "USER_SUSPENDED",
    "USER_BANNED",
    "USER_RESTORED",
    "REPORT_RESOLVED",
    "REPORT_DISMISSED",
];

const formatActionName = (action) => {
    if (!action) return "Unknown";
    return String(action)
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
};

const ActionBadge = ({ action }) => {
    const act = String(action || "").toUpperCase();
    let badgeClass = "secondary";
    if (act.includes("SUSPENDED") || act.includes("WARNING")) badgeClass = "warning";
    if (act.includes("BANNED")) badgeClass = "danger";
    if (act.includes("RESTORED") || act.includes("RESOLVED")) badgeClass = "success";
    if (act.includes("DISMISSED")) badgeClass = "secondary";

    return <span className={`badge ${badgeClass}`}>{formatActionName(act)}</span>;
};

function AuditLogs() {
    const navigate = useNavigate();
    const [actionFilter, setActionFilter] = useState("");
    const [adminIdInput, setAdminIdInput] = useState("");
    const [targetUserIdInput, setTargetUserIdInput] = useState("");
    const [reportIdInput, setReportIdInput] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [offset, setOffset] = useState(0);
    const [selectedLog, setSelectedLog] = useState(null);

    const limit = 50;

    const queryParams = {
        limit,
        offset,
        action: actionFilter || undefined,
        admin_id: adminIdInput.trim() || undefined,
        target_user_id: targetUserIdInput.trim() || undefined,
        report_id: reportIdInput.trim() ? Number(reportIdInput.trim()) : undefined,
        from: fromDate ? new Date(fromDate).toISOString() : undefined,
        to: toDate ? new Date(toDate + "T23:59:59.999Z").toISOString() : undefined,
    };

    const {
        data,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetAdminAuditLogsQuery(queryParams);

    const logs = data?.logs || [];
    const pagination = data?.pagination || { total: 0, limit, offset, has_more: false };

    const resetFilters = () => {
        setActionFilter("");
        setAdminIdInput("");
        setTargetUserIdInput("");
        setReportIdInput("");
        setFromDate("");
        setToDate("");
        setOffset(0);
    };

    const hasActiveFilters = Boolean(
        actionFilter || adminIdInput || targetUserIdInput || reportIdInput || fromDate || toDate
    );

    return (
        <div className="admin-page-wrapper">
            {/* Header Section */}
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">Admin Audit Trail</h1>
                    <p className="admin-page-desc">
                        Immutable historical record of all moderation and report lifecycle actions.
                    </p>
                </div>
                <div className="admin-header-actions">
                    <span className="badge secondary">Total Records: {pagination.total}</span>
                    <button
                        type="button"
                        className="admin-btn secondary sm"
                        onClick={() => refetch()}
                        disabled={isFetching}
                    >
                        {isFetching ? "Refreshing..." : "🔄 Refresh"}
                    </button>
                </div>
            </div>

            {/* Filter Bar Card */}
            <div className="admin-card audit-filter-card">
                <div className="admin-card-header">
                    <h3>Filter Audit Records</h3>
                    {hasActiveFilters && (
                        <button type="button" className="admin-btn secondary sm" onClick={resetFilters}>
                            Reset Filters
                        </button>
                    )}
                </div>
                <div className="admin-card-body">
                    <div className="audit-filter-grid">
                        <div className="form-group">
                            <label><span className="filter-icon">🎯</span> Action Type</label>
                            <select
                                className="form-input audit-select"
                                value={actionFilter}
                                onChange={(e) => {
                                    setActionFilter(e.target.value);
                                    setOffset(0);
                                }}
                            >
                                <option value="">All Actions</option>
                                {AUDIT_ACTIONS.map((act) => (
                                    <option key={act} value={act}>
                                        {formatActionName(act)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span className="filter-icon">👤</span> Admin Phone</label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="+91..."
                                value={adminIdInput}
                                onChange={(e) => {
                                    setAdminIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label><span className="filter-icon">📱</span> Target User Phone</label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="+91..."
                                value={targetUserIdInput}
                                onChange={(e) => {
                                    setTargetUserIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label><span className="filter-icon">📋</span> Report ID</label>
                            <input
                                type="number"
                                className="form-input"
                                placeholder="e.g. 42"
                                value={reportIdInput}
                                onChange={(e) => {
                                    setReportIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label><span className="filter-icon">📅</span> From Date</label>
                            <input
                                type="date"
                                className="form-input audit-date-input"
                                value={fromDate}
                                onChange={(e) => {
                                    setFromDate(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label><span className="filter-icon">📅</span> To Date</label>
                            <input
                                type="date"
                                className="form-input audit-date-input"
                                value={toDate}
                                onChange={(e) => {
                                    setToDate(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Error & Loading States */}
            {isError && (
                <div className="admin-error-text">
                    {error?.data?.error || "Failed to load audit logs."}
                </div>
            )}

            {/* Main Table Card */}
            {isLoading ? (
                <div className="moderation-loading-state">
                    <div className="spinner-sm"></div>
                    <p>Loading audit log entries...</p>
                </div>
            ) : logs.length === 0 ? (
                <div className="admin-card">
                    <div className="admin-empty-state" style={{ padding: "40px 20px" }}>
                        <span style={{ fontSize: "32px" }}>📜</span>
                        <p>No audit logs match the selected filters.</p>
                        {hasActiveFilters && (
                            <button type="button" className="admin-btn secondary sm" onClick={resetFilters} style={{ marginTop: "12px" }}>
                                Clear Filters
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="admin-card">
                    <div className="admin-table-wrapper">
                        <table className="admin-table audit-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Timestamp</th>
                                    <th>Action</th>
                                    <th>Admin</th>
                                    <th>Target User</th>
                                    <th>Report ID</th>
                                    <th>Reason / Note</th>
                                    <th style={{ textAlign: "right" }}>Inspect</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log) => (
                                    <tr key={log.id}>
                                        <td className="log-id">#{log.id}</td>
                                        <td className="log-time">{formatChatTimestamp(log.created_at)}</td>
                                        <td>
                                            <ActionBadge action={log.action} />
                                        </td>
                                        <td className="log-user">
                                            <strong>{log.admin?.display_name || log.admin_id}</strong>
                                        </td>
                                        <td className="log-user">
                                            {log.targetUser ? (
                                                <strong>{log.targetUser.display_name || log.target_user_id}</strong>
                                            ) : (
                                                <span style={{ color: "#94a3b8" }}>{log.target_user_id || "N/A"}</span>
                                            )}
                                        </td>
                                        <td>{log.report_id ? <span className="badge secondary">#{log.report_id}</span> : <span style={{ color: "#cbd5e1" }}>—</span>}</td>
                                        <td className="log-reason">
                                            {log.reason || "No reason specified"}
                                        </td>
                                        <td style={{ textAlign: "right" }}>
                                            <button
                                                type="button"
                                                className="admin-btn secondary sm"
                                                onClick={() => setSelectedLog(log)}
                                            >
                                                Inspect
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Pagination Bar */}
            {pagination.total > 0 && (
                <div className="audit-pagination-bar">
                    <button
                        type="button"
                        className="admin-btn secondary sm"
                        disabled={offset === 0}
                        onClick={() => setOffset(Math.max(0, offset - limit))}
                    >
                        ← Previous Page
                    </button>

                    <span className="pagination-info">
                        Showing {offset + 1}–{Math.min(offset + limit, pagination.total)} of {pagination.total} entries
                    </span>

                    <button
                        type="button"
                        className="admin-btn secondary sm"
                        disabled={!pagination.has_more}
                        onClick={() => setOffset(offset + limit)}
                    >
                        Next Page →
                    </button>
                </div>
            )}

            {/* Inspection Modal */}
            {selectedLog && (
                <div className="modal-backdrop" onClick={() => setSelectedLog(null)}>
                    <div
                        className="modal-container audit-inspect-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h3>Audit Record #{selectedLog.id}</h3>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setSelectedLog(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="modal-body">
                            <div className="inspect-row">
                                <label>Action & Time</label>
                                <div className="inspect-val-group">
                                    <ActionBadge action={selectedLog.action} />
                                    <span className="inspect-time">
                                        {new Date(selectedLog.created_at).toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            <div className="inspect-row">
                                <label>Executing Administrator</label>
                                <div className="inspect-box">
                                    <strong>{selectedLog.admin?.display_name || "Admin"}</strong> ({selectedLog.admin_id})
                                    {selectedLog.admin?.system_role && (
                                        <span className="badge primary" style={{ marginLeft: "8px" }}>
                                            {selectedLog.admin.system_role}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {selectedLog.target_user_id && (
                                <div className="inspect-row">
                                    <label>Target User</label>
                                    <div className="inspect-box-action">
                                        <div className="inspect-box">
                                            <strong>{selectedLog.targetUser?.display_name || selectedLog.target_user_id}</strong> ({selectedLog.target_user_id})
                                        </div>
                                        <button
                                            type="button"
                                            className="admin-btn secondary sm"
                                            onClick={() => {
                                                setSelectedLog(null);
                                                navigate(`/admin/users/${encodeURIComponent(selectedLog.target_user_id)}`);
                                            }}
                                        >
                                            View Profile →
                                        </button>
                                    </div>
                                </div>
                            )}

                            {selectedLog.report && (
                                <div className="inspect-row">
                                    <label>Associated Report Context</label>
                                    <div className="inspect-box">
                                        Report #{selectedLog.report.id} — Status: <strong>{selectedLog.report.status}</strong> — Reason: {selectedLog.report.reason}
                                    </div>
                                </div>
                            )}

                            <div className="inspect-row">
                                <label>Audit Rationale / Reason</label>
                                <div className="inspect-box text-block">
                                    {selectedLog.reason || "No rationale specified."}
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="admin-btn secondary"
                                onClick={() => setSelectedLog(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AuditLogs;
