import { useMemo, useState } from "react";
import "./MyReports.css";
import { useGetMyReportsQuery } from "../../api/reportApi";
import { REPORT_STATUSES } from "../../utils/reportConstants";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import { formatChatTimestamp } from "../../utils/dateHelpers";

const formatReportReason = (reason) => {
    if (!reason) {
        return "Unknown";
    }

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
    if (message?.deleted_for_everyone) {
        return "This message was deleted.";
    }

    switch (message?.type) {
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
            return message?.content || "Message unavailable";
    }
};

const ReportStatusBadge = ({ status }) => {
    const normalizedStatus = String(status || "").toUpperCase();

    return (
        <span
            className={`report-status-badge report-status-${normalizedStatus.toLowerCase()}`}
        >
            {formatReportStatus(normalizedStatus)}
        </span>
    );
};

const ReportCard = ({ report }) => {
    const reportedUser = report?.reportedUser;
    const reportedMessage = report?.reportedMessage;
    const chat = report?.chat;

    const reportedUserName =
        reportedUser?.display_name ||
        reportedUser?.phone_number ||
        report?.reported_user_id ||
        "Unknown user";

    return (
        <article className="report-card">
            <div className="report-card-header">
                <div>
                    <h3>{reportedUserName}</h3>
                    <p className="report-card-reason">
                        Reason: {formatReportReason(report?.reason)}
                    </p>
                </div>

                <ReportStatusBadge status={report?.status} />
            </div>

            {report?.description && (
                <div className="report-card-section">
                    <span className="report-card-label">Description</span>
                    <p>{report.description}</p>
                </div>
            )}

            {chat && (
                <div className="report-card-section">
                    <span className="report-card-label">Chat</span>
                    <p>{chat?.group_name || (chat?.chat_type === "GROUP" ? "Group Chat" : "Direct Chat")}</p>
                </div>
            )}

            {reportedMessage && (
                <div className="report-card-section">
                    <span className="report-card-label">Reported message</span>
                    <div className="reported-message-card-preview">
                        {getMessagePreview(reportedMessage)}
                    </div>
                </div>
            )}

            {report?.admin_note && (
                <div className="report-card-section report-admin-note">
                    <span className="report-card-label">Admin note</span>
                    <p>{report.admin_note}</p>
                </div>
            )}

            <div className="report-card-meta">
                {report?.created_at && (
                    <span>Submitted {formatChatTimestamp(report.created_at)}</span>
                )}

                {report?.reviewed_at && (
                    <span>Reviewed {formatChatTimestamp(report.reviewed_at)}</span>
                )}
            </div>
        </article>
    );
};

const MyReports = () => {
    const [statusFilter, setStatusFilter] = useState("ALL");

    const {
        data: reportsData = [],
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetMyReportsQuery(undefined, {
        refetchOnMountOrArgChange: true,
    });

    const reports = Array.isArray(reportsData?.reports)
        ? reportsData.reports
        : Array.isArray(reportsData)
        ? reportsData
        : [];

    const filteredReports = useMemo(() => {
        if (!Array.isArray(reports)) {
            return [];
        }

        if (statusFilter === "ALL") {
            return reports;
        }

        return reports.filter((report) => report?.status === statusFilter);
    }, [reports, statusFilter]);

    if (isLoading) {
        return (
            <div className="my-reports-page-container">
                <div className="reports-state">
                    <div className="reports-loader" />
                    <p>Loading reports...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="my-reports-page-container">
            {/* Top Header Bar */}
            <div className="my-reports-header-bar">
                {/* Left: My Reports Title */}
                <div className="my-reports-header-left">
                    <h1 className="my-reports-title">My Reports</h1>
                </div>

                {/* Center: Track reports you have submitted */}
                <div className="my-reports-header-center">
                    <p className="my-reports-subtitle">Track reports you have submitted.</p>
                </div>

                {/* Right: Refresh Button */}
                <div className="my-reports-header-right">
                    <button
                        type="button"
                        className="refresh-reports-btn"
                        onClick={() => refetch()}
                        disabled={isFetching}
                    >
                        {isFetching ? "Refreshing..." : "🔄 Refresh"}
                    </button>
                </div>
            </div>

            {/* Filters Pill Bar */}
            <div className="my-reports-filters-bar">
                <button
                    type="button"
                    className={
                        statusFilter === "ALL"
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setStatusFilter("ALL")}
                >
                    All
                </button>

                <button
                    type="button"
                    className={
                        statusFilter === REPORT_STATUSES.PENDING
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setStatusFilter(REPORT_STATUSES.PENDING)}
                >
                    Pending
                </button>

                <button
                    type="button"
                    className={
                        statusFilter === REPORT_STATUSES.UNDER_REVIEW
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setStatusFilter(REPORT_STATUSES.UNDER_REVIEW)}
                >
                    Under Review
                </button>

                <button
                    type="button"
                    className={
                        statusFilter === REPORT_STATUSES.RESOLVED
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setStatusFilter(REPORT_STATUSES.RESOLVED)}
                >
                    Resolved
                </button>

                <button
                    type="button"
                    className={
                        statusFilter === REPORT_STATUSES.DISMISSED
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setStatusFilter(REPORT_STATUSES.DISMISSED)}
                >
                    Dismissed
                </button>
            </div>

            {/* Main Content Area */}
            <div className="my-reports-main-content">
                {isError && (
                    <div className="reports-error-banner">
                        <span>
                            {getApiErrorMessage(
                                error,
                                "Unable to load your reports."
                            )}
                        </span>
                        <button type="button" onClick={() => refetch()}>
                            Retry
                        </button>
                    </div>
                )}

                {!isError && filteredReports.length === 0 && (
                    <div className="reports-empty-state">
                        <h3>No reports found</h3>
                        <p>
                            {statusFilter === "ALL"
                                ? "You have not submitted any reports yet."
                                : "No reports match this status."}
                        </p>
                    </div>
                )}

                {!isError && filteredReports.length > 0 && (
                    <div className="my-reports-list">
                        {filteredReports.map((report) => (
                            <ReportCard key={report.id} report={report} />
                        ))}
                    </div>
                )}

                {isFetching && !isLoading && (
                    <div className="reports-refreshing">Refreshing...</div>
                )}
            </div>
        </div>
    );
};

export default MyReports;
