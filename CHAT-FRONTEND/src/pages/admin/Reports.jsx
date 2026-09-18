import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    useGetAdminReportsQuery,
    useUpdateReportStatusMutation,
} from "../../api/reportApi";
import {
    REPORT_STATUSES,
    REPORT_ADMIN_NOTE_MAX_LENGTH,
} from "../../utils/reportConstants";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import { formatChatTimestamp } from "../../utils/dateHelpers";
import UserModerationPanel from "../../components/admin/UserModerationPanel";

const STATUS_ORDER = {
    [REPORT_STATUSES.PENDING]: 1,
    [REPORT_STATUSES.UNDER_REVIEW]: 2,
    [REPORT_STATUSES.RESOLVED]: 3,
    [REPORT_STATUSES.DISMISSED]: 4,
};

const formatReportReason = (reason) => {
    if (!reason) return "Unknown";
    return String(reason)
        .toLowerCase()
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

const formatReportStatus = (status) => {
    return formatReportReason(status);
};

const getMessagePreview = (message) => {
    if (!message) return null;
    if (message.deleted_for_everyone) {
        return "This message was deleted.";
    }
    switch (message.type) {
        case "IMAGE":
            return "📷 Image";
        case "VIDEO":
            return "🎥 Video";
        case "AUDIO":
            return "🎵 Audio";
        case "DOCUMENT":
            return "📄 Document";
        case "LOCATION":
            return "📍 Location";
        case "POLL":
            return "📊 Poll";
        case "TEXT":
        default:
            return message.content || "Message content unavailable";
    }
};

const ReportStatusBadge = ({ status }) => {
    const normalizedStatus = String(status || "").toUpperCase();
    return (
        <span className={`badge ${
            normalizedStatus === "RESOLVED"
                ? "success"
                : normalizedStatus === "DISMISSED"
                ? "secondary"
                : normalizedStatus === "UNDER_REVIEW"
                ? "info"
                : "warning"
        }`}>
            {formatReportStatus(normalizedStatus)}
        </span>
    );
};

function AdminReports() {
    const navigate = useNavigate();
    const [statusFilter, setStatusFilter] = useState("");
    const [selectedReport, setSelectedReport] = useState(null);
    const [actionStatus, setActionStatus] = useState("");
    const [adminNote, setAdminNote] = useState("");
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    const {
        data: reportsData = [],
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetAdminReportsQuery(
        {
            status: statusFilter || undefined,
            limit: 50,
            offset: 0,
        },
        {
            refetchOnMountOrArgChange: true,
        }
    );

    const [updateReportStatus, { isLoading: isUpdating }] = useUpdateReportStatusMutation();

    const rawReports = Array.isArray(reportsData?.reports)
        ? reportsData.reports
        : Array.isArray(reportsData)
        ? reportsData
        : [];

    const processedReports = useMemo(() => {
        if (!Array.isArray(rawReports) || rawReports.length === 0) return [];

        // 1. Assign sequential numbers based on ascending creation order
        const sortedAsc = [...rawReports].sort((a, b) => {
            const timeA = new Date(a.created_at || a.createdAt || 0).getTime() || Number(a.id) || 0;
            const timeB = new Date(b.created_at || b.createdAt || 0).getTime() || Number(b.id) || 0;
            return timeA - timeB;
        });

        const numberMap = new Map();
        sortedAsc.forEach((rep, idx) => {
            numberMap.set(rep.id, idx + 1);
        });

        // 2. Sort reports by:
        // Priority 1: Status (Pending -> Under Review -> Resolved -> Dismissed)
        // Priority 2: Recency DESC (most recent at top of each status group, 1st created at bottom)
        return [...rawReports]
            .map((rep) => ({
                ...rep,
                reportNumber: numberMap.get(rep.id) || rep.id,
            }))
            .sort((a, b) => {
                const priorityA = STATUS_ORDER[a.status] || 99;
                const priorityB = STATUS_ORDER[b.status] || 99;

                if (priorityA !== priorityB) {
                    return priorityA - priorityB;
                }

                const timeA = new Date(a.created_at || a.createdAt || 0).getTime() || Number(a.id) || 0;
                const timeB = new Date(b.created_at || b.createdAt || 0).getTime() || Number(b.id) || 0;
                return timeB - timeA;
            });
    }, [rawReports]);

    const handleOpenModal = (report) => {
        setSelectedReport(report);
        setAdminNote(report.admin_note || "");
        setActionError("");
        setActionSuccess("");

        if (report.status === REPORT_STATUSES.PENDING) {
            setActionStatus(REPORT_STATUSES.UNDER_REVIEW);
        } else if (report.status === REPORT_STATUSES.UNDER_REVIEW) {
            setActionStatus(REPORT_STATUSES.RESOLVED);
        } else {
            setActionStatus("");
        }
    };

    const handleCloseModal = () => {
        setSelectedReport(null);
        setActionStatus("");
        setAdminNote("");
        setActionError("");
        setActionSuccess("");
    };

    const handleStatusUpdate = async (e) => {
        e.preventDefault();
        if (!selectedReport || !actionStatus) return;

        setActionError("");
        setActionSuccess("");

        if (adminNote.length > REPORT_ADMIN_NOTE_MAX_LENGTH) {
            setActionError(`Admin note must be ${REPORT_ADMIN_NOTE_MAX_LENGTH} characters or less.`);
            return;
        }

        try {
            await updateReportStatus({
                reportId: selectedReport.id,
                status: actionStatus,
                adminNote,
            }).unwrap();

            setActionSuccess(`Report status updated to ${formatReportStatus(actionStatus)}.`);
            setTimeout(() => {
                handleCloseModal();
            }, 1200);
        } catch (err) {
            setActionError(getApiErrorMessage(err, "Failed to update report status"));
        }
    };

    if (isLoading) {
        return (
            <div className="admin-page-wrapper">
                <div className="admin-loading-text">Loading reports queue...</div>
            </div>
        );
    }

    return (
        <div className="admin-page-wrapper">
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">Admin Report Management</h1>
                    <p className="admin-page-desc">
                        Review reported violations, moderate reported users, and update resolution lifecycle.
                    </p>
                </div>
                <button
                    type="button"
                    className="admin-btn secondary"
                    onClick={() => refetch()}
                    disabled={isFetching}
                >
                    {isFetching ? "Refreshing..." : "🔄 Refresh"}
                </button>
            </div>

            {/* Filter Tabs */}
            <div className="admin-header-actions" style={{ justifyContent: "flex-start", gap: "8px" }}>
                <button
                    type="button"
                    className={`admin-btn ${statusFilter === "" ? "primary" : "secondary"}`}
                    onClick={() => setStatusFilter("")}
                >
                    All Statuses
                </button>
                <button
                    type="button"
                    className={`admin-btn ${statusFilter === REPORT_STATUSES.PENDING ? "primary" : "secondary"}`}
                    onClick={() => setStatusFilter(REPORT_STATUSES.PENDING)}
                >
                    Pending
                </button>
                <button
                    type="button"
                    className={`admin-btn ${statusFilter === REPORT_STATUSES.UNDER_REVIEW ? "primary" : "secondary"}`}
                    onClick={() => setStatusFilter(REPORT_STATUSES.UNDER_REVIEW)}
                >
                    Under Review
                </button>
                <button
                    type="button"
                    className={`admin-btn ${statusFilter === REPORT_STATUSES.RESOLVED ? "primary" : "secondary"}`}
                    onClick={() => setStatusFilter(REPORT_STATUSES.RESOLVED)}
                >
                    Resolved
                </button>
                <button
                    type="button"
                    className={`admin-btn ${statusFilter === REPORT_STATUSES.DISMISSED ? "primary" : "secondary"}`}
                    onClick={() => setStatusFilter(REPORT_STATUSES.DISMISSED)}
                >
                    Dismissed
                </button>
            </div>

            {isError && (
                <div className="admin-error-text">
                    {getApiErrorMessage(error, "Unable to load admin reports.")}
                </div>
            )}

            {!isError && processedReports.length === 0 && (
                <div className="admin-empty-state">
                    <h3>No reports found</h3>
                    <p>
                        {statusFilter
                            ? `No reports with status ${formatReportStatus(statusFilter)}.`
                            : "There are currently no reports in the system."}
                    </p>
                </div>
            )}

            {!isError && processedReports.length > 0 && (
                <div className="admin-dashboard-grid" style={{ gridTemplateColumns: "1fr" }}>
                    {processedReports.map((report) => {
                        const reporter = report.reporter;
                        const reportedUser = report.reportedUser;
                        const reportedMessage = report.reportedMessage;

                        const reporterName =
                            reporter?.display_name || reporter?.phone_number || report.reporter_id || "System";

                        const reportedName =
                            reportedUser?.display_name || reportedUser?.phone_number || report.reported_user_id || "Unknown";

                        const isTerminal =
                            report.status === REPORT_STATUSES.RESOLVED ||
                            report.status === REPORT_STATUSES.DISMISSED;

                        const reportNumber = report.reportNumber;

                        return (
                            <div key={report.id} className="admin-card">
                                <div className="admin-card-header">
                                    <div>
                                        <h3 style={{ fontSize: "16px" }}>
                                            Report {reportNumber} — {formatReportReason(report.reason)}
                                        </h3>
                                        <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                                            Reporter: <strong>{reporterName}</strong> → Reported: <strong>{reportedName}</strong>
                                        </span>
                                    </div>
                                    <div className="admin-header-actions">
                                        <ReportStatusBadge status={report.status} />
                                        <button
                                            type="button"
                                            className="admin-btn secondary"
                                            onClick={() => handleOpenModal(report)}
                                        >
                                            {isTerminal ? "View Details" : "Review Report"}
                                        </button>
                                    </div>
                                </div>

                                <div className="admin-card-body" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                    {report.description && (
                                        <div>
                                            <span style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>Description:</span>
                                            <p style={{ margin: "2px 0", fontSize: "13px" }}>{report.description}</p>
                                        </div>
                                    )}

                                    {reportedMessage && (
                                        <div style={{ background: "#0f172a", padding: "10px 14px", borderRadius: "8px", border: "1px solid #334155" }}>
                                            <span style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 600 }}>Reported Message Context:</span>
                                            <p style={{ margin: "4px 0 0 0", fontSize: "13px" }}>{getMessagePreview(reportedMessage)}</p>
                                        </div>
                                    )}

                                    {report.admin_note && (
                                        <div style={{ background: "rgba(56, 189, 248, 0.08)", padding: "10px 14px", borderRadius: "8px", border: "1px solid rgba(56, 189, 248, 0.2)" }}>
                                            <span style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 600 }}>Admin Resolution Note:</span>
                                            <p style={{ margin: "4px 0 0 0", fontSize: "13px" }}>{report.admin_note}</p>
                                        </div>
                                    )}

                                    <div style={{ display: "flex", gap: "16px", fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                                        {report.created_at && <span>Submitted {formatChatTimestamp(report.created_at)}</span>}
                                        {report.reviewed_at && <span>Reviewed {formatChatTimestamp(report.reviewed_at)}</span>}
                                        {report.reviewer && <span>Reviewer: {report.reviewer.display_name || report.reviewer.phone_number}</span>}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal Review Dialog */}
            {selectedReport && (
                <div className="modal-backdrop" onClick={handleCloseModal}>
                    <div
                        className="modal-container report-modal admin-review-modal"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: "680px", width: "95%", background: "#1e293b", color: "#f8fafc" }}
                    >
                        <div className="modal-header">
                            <h3>Review Report {selectedReport.reportNumber || selectedReport.id}</h3>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={handleCloseModal}
                                aria-label="Close modal"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="modal-body" style={{ maxHeight: "80vh", overflowY: "auto", padding: "20px" }}>
                            <div className="admin-review-summary" style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
                                <p style={{ margin: 0 }}>
                                    <strong>Reporter:</strong>{" "}
                                    {selectedReport.reporter?.display_name || selectedReport.reporter?.phone_number || selectedReport.reporter_id}
                                </p>
                                <p style={{ margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                                    <strong>Reported User:</strong>{" "}
                                    {selectedReport.reportedUser?.display_name || selectedReport.reportedUser?.phone_number || selectedReport.reported_user_id}
                                    <button
                                        type="button"
                                        className="admin-link-btn"
                                        onClick={() => {
                                            handleCloseModal();
                                            navigate(`/admin/users/${encodeURIComponent(selectedReport.reported_user_id || selectedReport.reportedUser?.phone_number)}`);
                                        }}
                                    >
                                        Inspect User Profile →
                                    </button>
                                </p>
                                <p style={{ margin: 0 }}>
                                    <strong>Reason:</strong> {formatReportReason(selectedReport.reason)}
                                </p>
                                <p style={{ margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                                    <strong>Current Status:</strong> <ReportStatusBadge status={selectedReport.status} />
                                </p>
                            </div>

                            {selectedReport.description && (
                                <div className="form-group">
                                    <span className="form-label">User Report Description</span>
                                    <div className="form-input disabled">{selectedReport.description}</div>
                                </div>
                            )}

                            {selectedReport.reportedMessage && (
                                <div className="form-group">
                                    <span className="form-label">Reported Message Context</span>
                                    <div className="form-input disabled">{getMessagePreview(selectedReport.reportedMessage)}</div>
                                </div>
                            )}

                            {/* Direct User Moderation Action Panel (Linked to this Report) */}
                            {selectedReport.reportedUser && (
                                <div style={{ borderTop: "1px solid #334155", paddingTop: "16px", marginTop: "16px" }}>
                                    <h4 style={{ margin: "0 0 8px 0", fontSize: "14px", color: "#fbbf24" }}>
                                        Direct Moderation Action on Reported User
                                    </h4>
                                    <UserModerationPanel user={selectedReport.reportedUser} reportId={selectedReport.id} />
                                </div>
                            )}

                            {actionError && (
                                <div className="admin-error-text" style={{ marginTop: "12px" }}>
                                    {actionError}
                                </div>
                            )}

                            {actionSuccess && (
                                <div className="settings-alert success" style={{ marginTop: "12px" }}>
                                    {actionSuccess}
                                </div>
                            )}

                            {/* Status transition form */}
                            {selectedReport.status !== REPORT_STATUSES.RESOLVED &&
                            selectedReport.status !== REPORT_STATUSES.DISMISSED ? (
                                <form onSubmit={handleStatusUpdate} style={{ marginTop: "20px", borderTop: "1px solid #334155", paddingTop: "16px" }}>
                                    <h4 style={{ margin: "0 0 12px 0", fontSize: "14px" }}>Update Report Resolution Lifecycle</h4>
                                    <div className="form-group">
                                        <label htmlFor="admin-action-select">Select Next Status</label>
                                        <select
                                            id="admin-action-select"
                                            value={actionStatus}
                                            onChange={(e) => setActionStatus(e.target.value)}
                                            disabled={isUpdating}
                                            className="form-input"
                                        >
                                            {selectedReport.status === REPORT_STATUSES.PENDING && (
                                                <>
                                                    <option value={REPORT_STATUSES.UNDER_REVIEW}>
                                                        Start Review (UNDER_REVIEW)
                                                    </option>
                                                    <option value={REPORT_STATUSES.DISMISSED}>
                                                        Dismiss Report (DISMISSED)
                                                    </option>
                                                </>
                                            )}

                                            {selectedReport.status === REPORT_STATUSES.UNDER_REVIEW && (
                                                <>
                                                    <option value={REPORT_STATUSES.RESOLVED}>
                                                        Resolve Report (RESOLVED)
                                                    </option>
                                                    <option value={REPORT_STATUSES.DISMISSED}>
                                                        Dismiss Report (DISMISSED)
                                                    </option>
                                                </>
                                            )}
                                        </select>
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="admin-note-input">
                                            Admin Resolution Note ({adminNote.length} / {REPORT_ADMIN_NOTE_MAX_LENGTH})
                                        </label>
                                        <textarea
                                            id="admin-note-input"
                                            value={adminNote}
                                            onChange={(e) => setAdminNote(e.target.value)}
                                            maxLength={REPORT_ADMIN_NOTE_MAX_LENGTH}
                                            rows={3}
                                            placeholder="Resolution details or rationale for audit trail..."
                                            disabled={isUpdating}
                                            className="form-textarea"
                                        />
                                    </div>

                                    <div className="admin-header-actions" style={{ marginTop: "16px", justifyContent: "flex-end" }}>
                                        <button
                                            type="button"
                                            className="admin-btn secondary"
                                            onClick={handleCloseModal}
                                            disabled={isUpdating}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="admin-btn primary"
                                            disabled={isUpdating || !actionStatus}
                                        >
                                            {isUpdating ? "Updating..." : "Save Report Status"}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div style={{ marginTop: "16px", borderTop: "1px solid #334155", paddingTop: "16px" }}>
                                    <p style={{ fontSize: "13px", color: "#94a3b8" }}>
                                        This report is in a terminal status (<strong>{selectedReport.status}</strong>).
                                    </p>
                                    {selectedReport.admin_note && (
                                        <div className="form-group">
                                            <span className="form-label">Resolution Admin Note</span>
                                            <div className="form-input disabled">{selectedReport.admin_note}</div>
                                        </div>
                                    )}
                                    <div className="admin-header-actions" style={{ marginTop: "16px", justifyContent: "flex-end" }}>
                                        <button type="button" className="admin-btn secondary" onClick={handleCloseModal}>
                                            Close
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminReports;
