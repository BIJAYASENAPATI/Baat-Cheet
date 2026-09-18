import { useState, useEffect } from "react";
import {
    useGetAdminSettingsQuery,
    useUpdateAdminSettingsMutation,
} from "../../api/systemApi";

function Settings() {
    const { data: settingsRes, isLoading } = useGetAdminSettingsQuery();
    const [updateSettings, { isLoading: isSaving }] = useUpdateAdminSettingsMutation();

    const [savedAlert, setSavedAlert] = useState(null); // { type: "success" | "error", message: string }
    const [settings, setSettings] = useState({
        allowRegistration: true,
        maintenanceMode: false,
        maxAttachmentMb: 25,
        autoFlagThreshold: 3,
        otpCooldownSeconds: 60,
        emailAlerts: true,
        reportAlerts: true,
    });

    useEffect(() => {
        if (settingsRes?.data) {
            const d = settingsRes.data;
            setSettings({
                allowRegistration: d.allow_registration ?? true,
                maintenanceMode: d.maintenance_mode ?? false,
                maxAttachmentMb: d.max_attachment_mb ?? 25,
                autoFlagThreshold: d.auto_flag_threshold ?? 3,
                otpCooldownSeconds: d.otp_cooldown_seconds ?? 60,
                emailAlerts: d.email_alerts ?? true,
                reportAlerts: d.report_alerts ?? true,
            });
        }
    }, [settingsRes]);

    const handleChange = (field, val) => {
        setSettings((prev) => ({ ...prev, [field]: val }));
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        setSavedAlert(null);

        try {
            const payload = {
                allow_registration: settings.allowRegistration,
                maintenance_mode: settings.maintenanceMode,
                max_attachment_mb: settings.maxAttachmentMb,
                auto_flag_threshold: settings.autoFlagThreshold,
                otp_cooldown_seconds: settings.otpCooldownSeconds,
                email_alerts: settings.emailAlerts,
                report_alerts: settings.reportAlerts,
            };

            await updateSettings(payload).unwrap();
            setSavedAlert({
                type: "success",
                message: "✓ System settings updated successfully! " +
                    (settings.maintenanceMode ? "Maintenance mode is now ACTIVE." : "Maintenance mode is INACTIVE."),
            });
            setTimeout(() => setSavedAlert(null), 5000);
        } catch (err) {
            console.error("Save settings failed:", err);
            setSavedAlert({
                type: "error",
                message: err?.data?.error || "Failed to update settings. Please try again.",
            });
        }
    };

    if (isLoading) {
        return (
            <div className="admin-page-wrapper">
                <div className="admin-loading-text">Loading system settings...</div>
            </div>
        );
    }

    return (
        <div className="admin-page-wrapper">
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">System Settings & Configuration</h1>
                    <p className="admin-page-desc">
                        Manage system policies, security parameters, and administrator preferences.
                    </p>
                </div>
                <button
                    type="button"
                    className="admin-btn primary"
                    disabled={isSaving}
                    onClick={handleSave}
                >
                    {isSaving ? "Saving..." : "💾 Save System Settings"}
                </button>
            </div>

            {savedAlert && (
                <div
                    className="admin-error-text"
                    style={{
                        background: savedAlert.type === "success" ? "#dcfce7" : "#fee2e2",
                        color: savedAlert.type === "success" ? "#15803d" : "#b91c1c",
                        borderColor: savedAlert.type === "success" ? "#86efac" : "#fca5a5",
                    }}
                >
                    {savedAlert.message}
                </div>
            )}

            <div className="admin-dashboard-grid">
                {/* System Controls */}
                <div className="admin-card">
                    <div className="admin-card-header">
                        <h3>⚙️ System & Registration Controls</h3>
                    </div>
                    <div className="admin-card-body">
                        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div className="form-group" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                <div>
                                    <strong>Allow New User Registration</strong>
                                    <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748b" }}>
                                        Permit new users to sign up for Baat-Cheet.
                                    </p>
                                </div>
                                <input
                                    id="setting-allow-registration"
                                    name="allowRegistration"
                                    type="checkbox"
                                    checked={settings.allowRegistration}
                                    onChange={(e) => handleChange("allowRegistration", e.target.checked)}
                                    style={{ width: "20px", height: "20px", cursor: "pointer" }}
                                />
                            </div>

                            <div className="form-group" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: "12px", background: settings.maintenanceMode ? "#fff7ed" : "transparent", borderRadius: "8px", border: settings.maintenanceMode ? "1px solid #ffedd5" : "none" }}>
                                <div>
                                    <strong style={{ color: settings.maintenanceMode ? "#c2410c" : "inherit" }}>
                                        Maintenance Mode {settings.maintenanceMode && "(ACTIVE)"}
                                    </strong>
                                    <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748b" }}>
                                        Restrict app access to system administrators only. Non-admin active users will be automatically logged out.
                                    </p>
                                </div>
                                <input
                                    id="setting-maintenance-mode"
                                    name="maintenanceMode"
                                    type="checkbox"
                                    checked={settings.maintenanceMode}
                                    onChange={(e) => handleChange("maintenanceMode", e.target.checked)}
                                    style={{ width: "20px", height: "20px", cursor: "pointer", accentColor: "#ea580c" }}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="setting-max-attachment-mb">Max Attachment File Size (MB)</label>
                                <input
                                    id="setting-max-attachment-mb"
                                    name="maxAttachmentMb"
                                    type="number"
                                    className="form-input"
                                    min={5}
                                    max={100}
                                    value={settings.maxAttachmentMb}
                                    onChange={(e) => handleChange("maxAttachmentMb", Number(e.target.value))}
                                />
                            </div>
                        </form>
                    </div>
                </div>

                {/* Moderation & Security Parameters */}
                <div className="admin-card">
                    <div className="admin-card-header">
                        <h3>🛡 Moderation & Security Parameters</h3>
                    </div>
                    <div className="admin-card-body">
                        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div className="form-group">
                                <label htmlFor="setting-auto-flag-threshold">Auto-Flag Report Threshold</label>
                                <input
                                    id="setting-auto-flag-threshold"
                                    name="autoFlagThreshold"
                                    type="number"
                                    className="form-input"
                                    min={1}
                                    max={10}
                                    value={settings.autoFlagThreshold}
                                    onChange={(e) => handleChange("autoFlagThreshold", Number(e.target.value))}
                                />
                                <span style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                    Number of reports before user is automatically flagged for review.
                                </span>
                            </div>

                            <div className="form-group">
                                <label htmlFor="setting-otp-cooldown-seconds">OTP Resend Cooldown (Seconds)</label>
                                <input
                                    id="setting-otp-cooldown-seconds"
                                    name="otpCooldownSeconds"
                                    type="number"
                                    className="form-input"
                                    min={30}
                                    max={300}
                                    value={settings.otpCooldownSeconds}
                                    onChange={(e) => handleChange("otpCooldownSeconds", Number(e.target.value))}
                                />
                            </div>

                            <div className="form-group" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                <div>
                                    <strong>Admin Email Alerts</strong>
                                    <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748b" }}>
                                        Receive email notifications when urgent reports are filed.
                                    </p>
                                </div>
                                <input
                                    id="setting-email-alerts"
                                    name="emailAlerts"
                                    type="checkbox"
                                    checked={settings.emailAlerts}
                                    onChange={(e) => handleChange("emailAlerts", e.target.checked)}
                                    style={{ width: "20px", height: "20px", cursor: "pointer" }}
                                />
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Settings;
