import { useState, useRef, useEffect } from "react";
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

function ActionTypeSelect({ value, onChange }) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("touchstart", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [isOpen]);

    return (
        <div className={`custom-select-wrapper ${isOpen ? "open" : ""}`} ref={dropdownRef}>
            <button
                type="button"
                className={`custom-select-trigger ${isOpen ? "open" : ""}`}
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <span className="custom-select-value">
                    {value ? (
                        <ActionBadge action={value} />
                    ) : (
                        <span className="custom-select-placeholder">All Actions</span>
                    )}
                </span>
                <span className={`custom-select-arrow ${isOpen ? "rotated" : ""}`}>
                    ▾
                </span>
            </button>

            {isOpen && (
                <div
                    className="custom-select-dropdown"
                    role="listbox"
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                >
                    <button
                        type="button"
                        className={`custom-select-option ${value === "" ? "selected" : ""}`}
                        onClick={() => {
                            onChange("");
                            setIsOpen(false);
                        }}
                        role="option"
                        aria-selected={value === ""}
                    >
                        <span>All Actions</span>
                        {value === "" && <span className="custom-select-check">✓</span>}
                    </button>
                    {AUDIT_ACTIONS.map((act) => {
                        const isSelected = value === act;
                        return (
                            <button
                                key={act}
                                type="button"
                                className={`custom-select-option ${isSelected ? "selected" : ""}`}
                                onClick={() => {
                                    onChange(act);
                                    setIsOpen(false);
                                }}
                                role="option"
                                aria-selected={isSelected}
                            >
                                <ActionBadge action={act} />
                                {isSelected && <span className="custom-select-check">✓</span>}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function CustomDatePicker({ value, onChange, placeholder = "Select date", align = "left" }) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    const initialDate = value ? new Date(value + "T00:00:00") : new Date();
    const [viewDate, setViewDate] = useState(initialDate);

    useEffect(() => {
        if (value) {
            setViewDate(new Date(value + "T00:00:00"));
        }
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("touchstart", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [isOpen]);

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const prevMonth = (e) => {
        e?.stopPropagation?.();
        setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const nextMonth = (e) => {
        e?.stopPropagation?.();
        setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const pad = (n) => String(n).padStart(2, "0");

    const getTodayStr = () => {
        const now = new Date();
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    };

    const todayStr = getTodayStr();

    const handleSelectDay = (day) => {
        const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
        onChange(dateStr);
        setIsOpen(false);
    };

    const handleSelectToday = () => {
        const t = getTodayStr();
        onChange(t);
        setViewDate(new Date());
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e?.stopPropagation?.();
        e?.preventDefault?.();
        onChange("");
        setIsOpen(false);
    };

    const formatDisplay = (val) => {
        if (!val) return "";
        try {
            const d = new Date(val + "T00:00:00");
            return d.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
            });
        } catch {
            return val;
        }
    };

    return (
        <div className={`custom-datepicker-wrapper ${isOpen ? "open" : ""}`} ref={dropdownRef}>
            <button
                type="button"
                className={`custom-datepicker-trigger ${isOpen ? "open" : ""}`}
                onClick={() => setIsOpen((prev) => !prev)}
                aria-expanded={isOpen}
            >
                <span className="custom-datepicker-text">
                    <span className="datepicker-icon">📅</span>
                    {value ? (
                        <span className="custom-datepicker-val">{formatDisplay(value)}</span>
                    ) : (
                        <span className="custom-datepicker-placeholder">{placeholder}</span>
                    )}
                </span>
                <span className="custom-datepicker-actions">
                    {value && (
                        <span
                            className="custom-datepicker-clear"
                            onClick={handleClear}
                            title="Clear date"
                            role="button"
                            tabIndex={0}
                        >
                            ✕
                        </span>
                    )}
                    <span className={`custom-select-arrow ${isOpen ? "rotated" : ""}`}>
                        ▾
                    </span>
                </span>
            </button>

            {isOpen && (
                <div
                    className={`custom-datepicker-dropdown ${align === "right" ? "align-right" : ""}`}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                >
                    <div className="datepicker-header">
                        <button
                            type="button"
                            className="datepicker-nav-btn"
                            onClick={prevMonth}
                            title="Previous Month"
                        >
                            ‹
                        </button>
                        <span className="datepicker-month-label">
                            {monthNames[month]} {year}
                        </span>
                        <button
                            type="button"
                            className="datepicker-nav-btn"
                            onClick={nextMonth}
                            title="Next Month"
                        >
                            ›
                        </button>
                    </div>

                    <div className="datepicker-weekdays">
                        <span>Su</span>
                        <span>Mo</span>
                        <span>Tu</span>
                        <span>We</span>
                        <span>Th</span>
                        <span>Fr</span>
                        <span>Sa</span>
                    </div>

                    <div className="datepicker-days-grid">
                        {Array.from({ length: firstDayIndex }).map((_, i) => (
                            <div key={`empty-${i}`} className="datepicker-day empty" />
                        ))}
                        {Array.from({ length: totalDays }).map((_, i) => {
                            const dayNum = i + 1;
                            const dayStr = `${year}-${pad(month + 1)}-${pad(dayNum)}`;
                            const isSelected = value === dayStr;
                            const isToday = todayStr === dayStr;

                            return (
                                <button
                                    key={dayNum}
                                    type="button"
                                    className={`datepicker-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
                                    onClick={() => handleSelectDay(dayNum)}
                                >
                                    {dayNum}
                                </button>
                            );
                        })}
                    </div>

                    <div className="datepicker-footer">
                        <button
                            type="button"
                            className="datepicker-footer-btn clear"
                            onClick={handleClear}
                        >
                            Clear
                        </button>
                        <button
                            type="button"
                            className="datepicker-footer-btn today"
                            onClick={handleSelectToday}
                        >
                            Today
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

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
                            <span className="form-label"><span className="filter-icon">🎯</span> Action Type</span>
                            <ActionTypeSelect
                                value={actionFilter}
                                onChange={(val) => {
                                    setActionFilter(val);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="audit-admin-phone"><span className="filter-icon">👤</span> Admin Phone</label>
                            <input
                                id="audit-admin-phone"
                                name="auditAdminPhone"
                                type="text"
                                className="form-input"
                                placeholder="+91..."
                                value={adminIdInput}
                                autoComplete="off"
                                onChange={(e) => {
                                    setAdminIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="audit-target-phone"><span className="filter-icon">📱</span> Target User Phone</label>
                            <input
                                id="audit-target-phone"
                                name="auditTargetUserPhone"
                                type="text"
                                className="form-input"
                                placeholder="+91..."
                                value={targetUserIdInput}
                                autoComplete="off"
                                onChange={(e) => {
                                    setTargetUserIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="audit-report-id"><span className="filter-icon">📋</span> Report ID</label>
                            <input
                                id="audit-report-id"
                                name="auditReportId"
                                type="number"
                                className="form-input"
                                placeholder="e.g. 42"
                                value={reportIdInput}
                                autoComplete="off"
                                onChange={(e) => {
                                    setReportIdInput(e.target.value);
                                    setOffset(0);
                                }}
                            />
                        </div>

                        <div className="form-group">
                            <span className="form-label"><span className="filter-icon">📅</span> From Date</span>
                            <CustomDatePicker
                                value={fromDate}
                                onChange={(val) => {
                                    setFromDate(val);
                                    setOffset(0);
                                }}
                                placeholder="Select from date"
                                align="left"
                            />
                        </div>

                        <div className="form-group">
                            <span className="form-label"><span className="filter-icon">📅</span> To Date</span>
                            <CustomDatePicker
                                value={toDate}
                                onChange={(val) => {
                                    setToDate(val);
                                    setOffset(0);
                                }}
                                placeholder="Select to date"
                                align="right"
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
                <div className="admin-card audit-empty-card">
                    <div className="audit-empty-state">
                        <div className="audit-empty-icon-box">
                            <span className="audit-empty-icon">📋</span>
                        </div>
                        <h4 className="audit-empty-title">No Audit Records Found</h4>
                        <p className="audit-empty-desc">
                            {hasActiveFilters
                                ? "No moderation or system events match your selected filters. Try resetting the filters to view all entries."
                                : "No audit trail records have been logged in the system yet."}
                        </p>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="admin-btn secondary sm audit-empty-btn"
                                onClick={resetFilters}
                            >
                                ✕ Reset Filters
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
                                <span className="inspect-label">Action & Time</span>
                                <div className="inspect-val-group">
                                    <ActionBadge action={selectedLog.action} />
                                    <span className="inspect-time">
                                        {new Date(selectedLog.created_at).toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            <div className="inspect-row">
                                <span className="inspect-label">Executing Administrator</span>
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
                                    <span className="inspect-label">Target User</span>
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
                                    <span className="inspect-label">Associated Report Context</span>
                                    <div className="inspect-box">
                                        Report #{selectedLog.report.id} — Status: <strong>{selectedLog.report.status}</strong> — Reason: {selectedLog.report.reason}
                                    </div>
                                </div>
                            )}

                            <div className="inspect-row">
                                <span className="inspect-label">Audit Rationale / Reason</span>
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
