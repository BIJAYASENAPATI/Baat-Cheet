import React, { useState } from "react";
import {
    useGetBlockedUsersQuery,
    useBlockUserMutation,
    useUnblockUserMutation,
} from "../../api/blockApi";
import SettingsSection from "../../components/settings/SettingsSection";

const PrivacySettings = () => {
    const { data: blockedList = [], isLoading } = useGetBlockedUsersQuery();
    const [blockUser, { isLoading: isBlocking }] = useBlockUserMutation();
    const [unblockUser, { isLoading: isUnblocking }] = useUnblockUserMutation();

    const [blockPhoneInput, setBlockPhoneInput] = useState("");
    const [feedback, setFeedback] = useState({ type: null, message: "" });

    const handleBlockSubmit = async (e) => {
        e.preventDefault();
        const phone = blockPhoneInput.trim();
        if (!phone) return;

        setFeedback({ type: null, message: "" });
        try {
            await blockUser(phone).unwrap();
            setFeedback({ type: "success", message: `User ${phone} blocked successfully.` });
            setBlockPhoneInput("");
        } catch (err) {
            const errMsg = err?.data?.error || err?.message || "Failed to block user.";
            setFeedback({ type: "error", message: errMsg });
        }
    };

    const handleUnblock = async (phone) => {
        setFeedback({ type: null, message: "" });
        try {
            await unblockUser(phone).unwrap();
            setFeedback({ type: "success", message: `User ${phone} unblocked.` });
        } catch (err) {
            const errMsg = err?.data?.error || err?.message || "Failed to unblock user.";
            setFeedback({ type: "error", message: errMsg });
        }
    };

    return (
        <SettingsSection
            title="Privacy & Blocked Users"
            description="Manage users you have blocked from sending you direct messages or calls."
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

            <div className="privacy-info-box">
                <h4>ℹ️ Presence & Status Information</h4>
                <p>
                    Your online status and last-seen timestamps are real-time features managed automatically when you are connected to Baat-Cheet.
                </p>
            </div>

            <div className="blocked-users-wrapper">
                <h4>Blocked Users Management</h4>

                <form onSubmit={handleBlockSubmit} className="block-user-form">
                    <label htmlFor="block-phone-input" className="sr-only">Phone number to block</label>
                    <input
                        id="block-phone-input"
                        name="blockPhone"
                        type="text"
                        value={blockPhoneInput}
                        onChange={(e) => setBlockPhoneInput(e.target.value)}
                        placeholder="Enter phone number to block..."
                        className="form-input"
                        autoComplete="tel"
                        required
                    />
                    <button
                        type="submit"
                        disabled={isBlocking}
                        className="settings-save-btn danger-btn"
                    >
                        {isBlocking ? "Blocking..." : "Block User"}
                    </button>
                </form>

                {isLoading ? (
                    <div className="settings-loading">
                        <span>⏳ Loading blocked users...</span>
                    </div>
                ) : blockedList.length === 0 ? (
                    <p className="no-records-text">You haven't blocked any users.</p>
                ) : (
                    <ul className="blocked-users-list">
                        {blockedList.map((record) => {
                            const phone = record.blocked;
                            return (
                                <li key={record.id || phone} className="blocked-user-item">
                                    <div className="blocked-user-info">
                                        <span className="blocked-user-avatar">🚫</span>
                                        <span className="blocked-user-phone">{phone}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleUnblock(phone)}
                                        disabled={isUnblocking}
                                        className="unblock-btn"
                                    >
                                        Unblock
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </SettingsSection>
    );
};

export default PrivacySettings;
