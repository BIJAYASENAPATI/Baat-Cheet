import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useChangePasswordMutation } from "../../api/authApi";
import { logoutLocal } from "../../store/slices/authSlice";
import { disconnectSocket } from "../../socket/socketClient";
import SettingsSection from "../../components/settings/SettingsSection";

const SecuritySettings = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [changePassword, { isLoading }] = useChangePasswordMutation();

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [feedback, setFeedback] = useState({ type: null, message: "" });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFeedback({ type: null, message: "" });

        if (newPassword !== confirmPassword) {
            setFeedback({
                type: "error",
                message: "New password and confirmation do not match.",
            });
            return;
        }

        if (newPassword === currentPassword) {
            setFeedback({
                type: "error",
                message: "New password must be different from your current password.",
            });
            return;
        }

        try {
            const res = await changePassword({
                currentPassword,
                newPassword,
            }).unwrap();

            setFeedback({
                type: "success",
                message:
                    res?.message ||
                    "Password changed successfully. Sessions revoked. Logging out...",
            });

            // Password change revokes all refresh sessions on backend
            // Frontend must immediately clean up auth state and redirect to login
            setTimeout(() => {
                disconnectSocket();
                dispatch(logoutLocal());
                navigate("/login", {
                    state: {
                        message:
                            "Password changed successfully. Please log in with your new password.",
                    },
                });
            }, 1500);
        } catch (err) {
            const errMsg =
                err?.data?.error ||
                err?.message ||
                "Failed to change password. Please check your current password.";
            setFeedback({ type: "error", message: errMsg });
        }
    };

    return (
        <SettingsSection
            title="Security & Password"
            description="Update your account password. Changing your password will log you out across all active sessions for security."
        >
            {feedback.message && (
                <div
                    className={
                        feedback.type === "success"
                            ? "settings-alert success"
                            : "settings-alert error"
                    }
                >
                    {feedback.type === "success" ? "✅ " : "⚠️ "}
                    {feedback.message}
                </div>
            )}

            <form onSubmit={handleSubmit} className="settings-form">
                <div className="form-group">
                    <label htmlFor="currentPassword">Current Password</label>
                    <input
                        id="currentPassword"
                        name="currentPassword"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        className="form-input"
                        placeholder="Enter your current password"
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="newPassword">New Password</label>
                    <input
                        id="newPassword"
                        name="newPassword"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        className="form-input"
                        placeholder="Enter new password"
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="confirmPassword">Confirm New Password</label>
                    <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        autoComplete="new-password"
                        className="form-input"
                        placeholder="Re-enter new password"
                    />
                </div>

                <div className="form-actions">
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="settings-save-btn danger-btn"
                    >
                        {isLoading ? "Updating Password..." : "Update Password"}
                    </button>
                </div>
            </form>
        </SettingsSection>
    );
};

export default SecuritySettings;
