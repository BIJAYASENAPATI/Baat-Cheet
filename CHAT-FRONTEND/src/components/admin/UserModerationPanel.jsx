import { useState } from "react";
import {
    useWarnUserMutation,
    useSuspendUserMutation,
    useBanUserMutation,
    useUnbanUserMutation,
} from "../../api/adminModerationApi";
import { useAuth } from "../../hooks/useAuth";
import { getAdminMutationErrorMessage } from "../../utils/adminModeration";

function UserModerationPanel({ user, reportId = null, onActionComplete }) {
    const { user: currentUser } = useAuth();
    const [activeAction, setActiveAction] = useState(null); // "WARN" | "SUSPEND" | "BAN" | "UNBAN" | null
    const [statusAlert, setStatusAlert] = useState(null); // { type: 'success' | 'error', text: string }

    // Form inputs
    const [reason, setReason] = useState("");
    const [warnMessage, setWarnMessage] = useState("");
    const [suspendDays, setSuspendDays] = useState(7);
    const [banConfirm, setBanConfirm] = useState(false);

    // RTK Mutations
    const [warnUser, { isLoading: isWarning }] = useWarnUserMutation();
    const [suspendUser, { isLoading: isSuspending }] = useSuspendUserMutation();
    const [banUser, { isLoading: isBanning }] = useBanUserMutation();
    const [unbanUser, { isLoading: isUnbanning }] = useUnbanUserMutation();

    if (!user) return null;

    const isSystemAdmin = user.system_role === "SYSTEM_ADMIN";
    const isSelf = user.phone_number === currentUser?.phone_number;
    const canModerate = !isSystemAdmin && !isSelf;

    const isSuspendedOrBanned = user.account_status === "SUSPENDED" || user.account_status === "BANNED";

    const resetForms = () => {
        setActiveAction(null);
        setReason("");
        setWarnMessage("");
        setSuspendDays(7);
        setBanConfirm(false);
    };

    const handleWarnSubmit = async (e) => {
        e.preventDefault();
        setStatusAlert(null);
        if (!reason.trim() || !warnMessage.trim()) return;

        try {
            const res = await warnUser({
                userId: user.phone_number,
                reason: reason.trim(),
                message: warnMessage.trim(),
                report_id: reportId ? Number(reportId) : null,
            }).unwrap();

            setStatusAlert({ type: "success", text: res?.message || "Warning issued successfully!" });
            resetForms();
            onActionComplete?.();
        } catch (err) {
            setStatusAlert({ type: "error", text: getAdminMutationErrorMessage(err) });
        }
    };

    const handleSuspendSubmit = async (e) => {
        e.preventDefault();
        setStatusAlert(null);
        if (!reason.trim() || suspendDays < 1 || suspendDays > 365) return;

        try {
            const res = await suspendUser({
                userId: user.phone_number,
                reason: reason.trim(),
                days: Number(suspendDays),
                report_id: reportId ? Number(reportId) : null,
            }).unwrap();

            setStatusAlert({ type: "success", text: res?.message || "User suspended successfully!" });
            resetForms();
            onActionComplete?.();
        } catch (err) {
            setStatusAlert({ type: "error", text: getAdminMutationErrorMessage(err) });
        }
    };

    const handleBanSubmit = async (e) => {
        e.preventDefault();
        setStatusAlert(null);
        if (!reason.trim() || !banConfirm) return;

        try {
            const res = await banUser({
                userId: user.phone_number,
                reason: reason.trim(),
                report_id: reportId ? Number(reportId) : null,
            }).unwrap();

            setStatusAlert({ type: "success", text: res?.message || "User permanently banned!" });
            resetForms();
            onActionComplete?.();
        } catch (err) {
            setStatusAlert({ type: "error", text: getAdminMutationErrorMessage(err) });
        }
    };

    const handleUnbanSubmit = async () => {
        setStatusAlert(null);
        try {
            const res = await unbanUser({ userId: user.phone_number }).unwrap();
            setStatusAlert({ type: "success", text: res?.message || "User account access restored!" });
            resetForms();
            onActionComplete?.();
        } catch (err) {
            setStatusAlert({ type: "error", text: getAdminMutationErrorMessage(err) });
        }
    };

    return (
        <div className="admin-moderation-panel" style={{ marginTop: "24px" }}>
            <h3 style={{ fontSize: "16px", marginBottom: "12px" }}>Account Moderation Controls</h3>

            {statusAlert && (
                <div className={`settings-alert ${statusAlert.type}`} style={{ marginBottom: "16px" }}>
                    {statusAlert.text}
                </div>
            )}

            {!canModerate ? (
                <div className="privacy-info-box">
                    <p style={{ margin: 0 }}>
                        {isSelf
                            ? "You cannot moderate your own account."
                            : "SYSTEM_ADMIN role accounts are protected from moderation."}
                    </p>
                </div>
            ) : (
                <div className="admin-header-actions" style={{ flexWrap: "wrap", gap: "10px" }}>
                    {isSuspendedOrBanned ? (
                        <button
                            type="button"
                            className="admin-btn primary"
                            disabled={isUnbanning}
                            onClick={handleUnbanSubmit}
                        >
                            {isUnbanning ? "Restoring..." : "Restore Account (Unban)"}
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="admin-btn secondary"
                                onClick={() => setActiveAction(activeAction === "WARN" ? null : "WARN")}
                            >
                                ⚠️ Issue Warning
                            </button>

                            <button
                                type="button"
                                className="admin-btn secondary"
                                style={{ borderColor: "#f59e0b", color: "#fbbf24" }}
                                onClick={() => setActiveAction(activeAction === "SUSPEND" ? null : "SUSPEND")}
                            >
                                ⏳ Suspend Account
                            </button>

                            <button
                                type="button"
                                className="admin-btn danger"
                                onClick={() => setActiveAction(activeAction === "BAN" ? null : "BAN")}
                            >
                                🚫 Ban Account
                            </button>
                        </>
                    )}
                </div>
            )}

            {/* WARN FORM */}
            {activeAction === "WARN" && canModerate && (
                <form onSubmit={handleWarnSubmit} className="settings-form" style={{ marginTop: "16px", background: "#f8fafc", padding: "16px", borderRadius: "10px", border: "1px solid #cbd5e1" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#d97706" }}>Issue Warning to User</h4>
                    <div className="form-group">
                        <label>Warning Reason (Max 255 chars)</label>
                        <input
                            type="text"
                            className="form-input"
                            maxLength={255}
                            required
                            placeholder="e.g. Inappropriate profile picture"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <label>Warning Message for User (Max 5000 chars)</label>
                        <textarea
                            className="form-textarea"
                            rows={3}
                            maxLength={5000}
                            required
                            placeholder="Please update your avatar to comply with community guidelines..."
                            value={warnMessage}
                            onChange={(e) => setWarnMessage(e.target.value)}
                        />
                    </div>
                    <div className="admin-header-actions" style={{ marginTop: "12px" }}>
                        <button type="submit" className="admin-btn primary" disabled={isWarning}>
                            {isWarning ? "Issuing Warning..." : "Send Warning"}
                        </button>
                        <button type="button" className="admin-btn secondary" onClick={resetForms}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* SUSPEND FORM */}
            {activeAction === "SUSPEND" && canModerate && (
                <form onSubmit={handleSuspendSubmit} className="settings-form" style={{ marginTop: "16px", background: "#fffbeb", padding: "16px", borderRadius: "10px", border: "1px solid #fde68a" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#b45309" }}>Suspend User Account</h4>
                    <div className="form-group">
                        <label>Suspension Duration (Days: 1–365)</label>
                        <input
                            type="number"
                            className="form-input"
                            min={1}
                            max={365}
                            required
                            value={suspendDays}
                            onChange={(e) => setSuspendDays(e.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <label>Reason for Suspension (Max 1000 chars)</label>
                        <textarea
                            className="form-textarea"
                            rows={3}
                            maxLength={1000}
                            required
                            placeholder="Repeated violations of terms..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>
                    <div className="admin-header-actions" style={{ marginTop: "12px" }}>
                        <button type="submit" className="admin-btn warning" disabled={isSuspending}>
                            {isSuspending ? "Suspending..." : `Confirm ${suspendDays}-Day Suspension`}
                        </button>
                        <button type="button" className="admin-btn secondary" onClick={resetForms}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {/* BAN FORM */}
            {activeAction === "BAN" && canModerate && (
                <form onSubmit={handleBanSubmit} className="settings-form" style={{ marginTop: "16px", background: "#fef2f2", padding: "16px", borderRadius: "10px", border: "1px solid #fca5a5" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#b91c1c" }}>Permanently Ban User Account</h4>
                    <div className="form-group">
                        <label>Reason for Ban (Max 1000 chars)</label>
                        <textarea
                            className="form-textarea"
                            rows={3}
                            maxLength={1000}
                            required
                            placeholder="Severe misconduct / illegal activity..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>
                    <div className="form-group" style={{ flexDirection: "row", alignItems: "center", gap: "8px" }}>
                        <input
                            type="checkbox"
                            id="ban-confirm-chk"
                            className="toggle-checkbox"
                            checked={banConfirm}
                            onChange={(e) => setBanConfirm(e.target.checked)}
                        />
                        <label htmlFor="ban-confirm-chk" style={{ fontSize: "13px", color: "#b91c1c" }}>
                            I confirm this will immediately revoke access and terminate all active sessions.
                        </label>
                    </div>
                    <div className="admin-header-actions" style={{ marginTop: "12px" }}>
                        <button type="submit" className="admin-btn danger" disabled={isBanning || !banConfirm}>
                            {isBanning ? "Banning User..." : "Execute Permanent Ban"}
                        </button>
                        <button type="button" className="admin-btn secondary" onClick={resetForms}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}

export default UserModerationPanel;
