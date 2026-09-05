import { useMemo, useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import "./MyReports.css";
import {
    useGetWarningsQuery,
    useAcknowledgeWarningMutation,
} from "../../api/warningApi";
import { baseApi } from "../../api/baseApi";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import { formatChatTimestamp } from "../../utils/dateHelpers";

const formatWarningReason = (reason) => {
    if (!reason) return "Moderation Warning";
    return String(reason)
        .toLowerCase()
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

function Warnings() {
    const dispatch = useDispatch();
    const [filter, setFilter] = useState("ALL");
    const [actionError, setActionError] = useState("");
    const isAuthenticated = useSelector(
        (state) => Boolean(state.auth?.isAuthenticated && state.auth?.accessToken)
    );

    const {
        data: warningsData = [],
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetWarningsQuery(
        { limit: 50, offset: 0 },
        { skip: !isAuthenticated, refetchOnMountOrArgChange: true }
    );

    useEffect(() => {
        dispatch(
            baseApi.util.invalidateTags([
                { type: "Notification", id: "LIST" },
                { type: "Notification", id: "UNREAD_COUNT" },
            ])
        );
    }, [dispatch]);

    const [acknowledgeWarning, { isLoading: isAcknowledging }] =
        useAcknowledgeWarningMutation();

    const warnings = Array.isArray(warningsData) ? warningsData : [];

    const warningNoticeNumbers = useMemo(() => {
        const sorted = [...warnings].sort((a, b) => {
            const timeA = new Date(a.created_at || a.createdAt || 0).getTime();
            const timeB = new Date(b.created_at || b.createdAt || 0).getTime();
            if (timeA !== timeB) return timeA - timeB;
            return a.id - b.id;
        });

        const map = {};
        sorted.forEach((w, index) => {
            map[w.id] = index + 1;
        });
        return map;
    }, [warnings]);

    const filteredWarnings = useMemo(() => {
        if (filter === "UNACKNOWLEDGED") {
            return warnings.filter((w) => !w.acknowledged);
        }
        if (filter === "ACKNOWLEDGED") {
            return warnings.filter((w) => w.acknowledged);
        }
        return warnings;
    }, [warnings, filter]);

    const handleAcknowledge = async (warningId) => {
        setActionError("");
        try {
            await acknowledgeWarning(warningId).unwrap();
        } catch (err) {
            setActionError(
                getApiErrorMessage(err, "Failed to acknowledge warning")
            );
        }
    };

    if (isLoading) {
        return (
            <div className="my-reports-page-container">
                <div className="reports-state">
                    <div className="reports-loader" />
                    <p>Loading account warnings...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="my-reports-page-container">
            {/* Top Header Bar */}
            <div className="my-reports-header-bar">
                {/* Left: Account Warnings Title */}
                <div className="my-reports-header-left">
                    <h1 className="my-reports-title">Account Warnings</h1>
                </div>

                {/* Center: Subtitle Description */}
                <div className="my-reports-header-center">
                    <p className="my-reports-subtitle">
                        Review official moderation notices issued to your account.
                    </p>
                </div>

                {/* Right: Empty placeholder for balance */}
                <div className="my-reports-header-right" />
            </div>

            {/* Filter Pills Bar */}
            <div className="my-reports-filters-bar">
                <button
                    type="button"
                    className={
                        filter === "ALL"
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setFilter("ALL")}
                >
                    All Warnings
                </button>
                <button
                    type="button"
                    className={
                        filter === "UNACKNOWLEDGED"
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setFilter("UNACKNOWLEDGED")}
                >
                    Unacknowledged
                </button>
                <button
                    type="button"
                    className={
                        filter === "ACKNOWLEDGED"
                            ? "report-filter-btn active"
                            : "report-filter-btn"
                    }
                    onClick={() => setFilter("ACKNOWLEDGED")}
                >
                    Acknowledged
                </button>
            </div>

            {/* Main Content Scroll Area */}
            <div className="my-reports-main-content">
                {isError && (
                    <div className="reports-error-banner">
                        <span>
                            {getApiErrorMessage(error, "Unable to load account warnings.")}
                        </span>
                        <button type="button" onClick={() => refetch()}>
                            Retry
                        </button>
                    </div>
                )}

                {actionError && (
                    <div className="reports-error-banner">
                        <span>⚠️ {actionError}</span>
                    </div>
                )}

                {!isError && filteredWarnings.length === 0 && (
                    <div className="reports-empty-state">
                        <h3>No warnings found</h3>
                        <p>
                            {filter === "ALL"
                                ? "Your account is in good standing with no moderation warnings."
                                : `No ${filter.toLowerCase()} warnings found.`}
                        </p>
                    </div>
                )}

                {!isError && filteredWarnings.length > 0 && (
                    <div className="my-reports-list">
                        {filteredWarnings.map((warning) => (
                            <article
                                key={warning.id}
                                className={`report-card warning-card ${
                                    !warning.acknowledged ? "warning-card-unack" : ""
                                }`}
                            >
                                <div className="report-card-header">
                                    <div>
                                        <h3>⚠️ {formatWarningReason(warning.reason)}</h3>
                                        <p className="warning-card-issuer">
                                            Official Notice {warningNoticeNumbers[warning.id] || warning.id}
                                        </p>
                                    </div>
                                    <span
                                        className={`report-status-badge ${
                                            warning.acknowledged
                                                ? "report-status-resolved"
                                                : "report-status-pending"
                                        }`}
                                    >
                                        {warning.acknowledged
                                            ? "Acknowledged"
                                            : "Action Required"}
                                    </span>
                                </div>

                                <div className="report-card-section warning-card-body">
                                    <p>{warning.message}</p>
                                </div>

                                <div className="report-card-meta warning-card-footer">
                                    <span>
                                        Issued {formatChatTimestamp(warning.created_at)}
                                    </span>
                                    {warning.acknowledged && warning.acknowledged_at && (
                                        <span>
                                            Acknowledged {formatChatTimestamp(warning.acknowledged_at)}
                                        </span>
                                    )}

                                    {!warning.acknowledged && (
                                        <button
                                            type="button"
                                            className="acknowledge-btn"
                                            onClick={() => handleAcknowledge(warning.id)}
                                            disabled={isAcknowledging}
                                        >
                                            {isAcknowledging
                                                ? "Acknowledging..."
                                                : "Acknowledge Warning"}
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {isFetching && !isLoading && (
                    <div className="reports-refreshing">Refreshing...</div>
                )}
            </div>
        </div>
    );
}

export default Warnings;
