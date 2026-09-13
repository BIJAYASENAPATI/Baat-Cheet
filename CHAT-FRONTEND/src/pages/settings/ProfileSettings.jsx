import React, { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import {
    useGetMyProfileQuery,
    useUpdateMyProfileMutation,
    useUploadProfileAvatarMutation,
} from "../../api/userApi";
import { setCurrentUser } from "../../store/slices/authSlice";
import SettingsSection from "../../components/settings/SettingsSection";
import { useLogout } from "../../hooks/useLogout";

const ProfileSettings = () => {
    const dispatch = useDispatch();
    const { logout, isLoggingOut } = useLogout();
    const { data: profile, isLoading, refetch } = useGetMyProfileQuery();
    const [updateProfile, { isLoading: isUpdating }] = useUpdateMyProfileMutation();
    const [uploadAvatar, { isLoading: isUploading }] = useUploadProfileAvatarMutation();

    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [statusBio, setStatusBio] = useState("");
    const [avatarUrl, setAvatarUrl] = useState("");

    const [feedback, setFeedback] = useState({ type: null, message: "" });

    useEffect(() => {
        if (profile) {
            setDisplayName(profile.display_name || "");
            setEmail(profile.email || "");
            setStatusBio(profile.status_bio || "");
            setAvatarUrl(profile.avatar_url || "");
        }
    }, [profile]);

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const formData = new FormData();
        formData.append("avatar", file);

        setFeedback({ type: null, message: "" });
        try {
            const res = await uploadAvatar(formData).unwrap();
            const newAvatar = res.avatar_url || res.url;
            if (newAvatar) {
                setAvatarUrl(newAvatar);
                if (profile) {
                    const updatedUser = { ...profile, avatar_url: newAvatar };
                    dispatch(setCurrentUser(updatedUser));
                }
                setFeedback({ type: "success", message: "Avatar uploaded successfully!" });
            }
        } catch (err) {
            const errMsg = err?.data?.error || err?.message || "Failed to upload avatar.";
            setFeedback({ type: "error", message: errMsg });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFeedback({ type: null, message: "" });

        try {
            const res = await updateProfile({
                display_name: displayName.trim(),
                email: (profile?.email || email || "").trim(),
                status_bio: statusBio.trim(),
                avatar_url: avatarUrl,
            }).unwrap();

            const updatedUser = res.user || {
                ...profile,
                display_name: displayName.trim(),
                email: (profile?.email || email || "").trim(),
                status_bio: statusBio.trim(),
                avatar_url: avatarUrl,
            };

            dispatch(setCurrentUser(updatedUser));
            setFeedback({ type: "success", message: "Profile updated successfully!" });
            refetch();
        } catch (err) {
            const errMsg = err?.data?.error || err?.message || "Failed to update profile.";
            setFeedback({ type: "error", message: errMsg });
        }
    };

    if (isLoading) {
        return (
            <div className="settings-loading">
                <span>⏳ Loading profile settings...</span>
            </div>
        );
    }

    const avatarHeaderAction = (
        <label
            className="header-avatar-clickable"
            title="Click to change avatar"
            aria-label="Click to change avatar"
        >
            <div className="header-avatar-circle">
                {avatarUrl ? (
                    <img
                        src={avatarUrl}
                        alt="Avatar preview"
                        className="header-avatar-img"
                    />
                ) : (
                    <div className="header-avatar-placeholder">
                        {(displayName?.[0] || "?").toUpperCase()}
                    </div>
                )}
                <div className="header-avatar-overlay">
                    <span className="header-avatar-icon">{isUploading ? "⏳" : "📷"}</span>
                </div>
            </div>
            <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                disabled={isUploading}
                style={{ display: "none" }}
            />
        </label>
    );

    return (
        <SettingsSection
            title="Profile & Bio Settings"
            description="Manage your public profile details, status bio, and avatar."
            headerAction={avatarHeaderAction}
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
                    <label htmlFor="phone_number">Phone Number (Account Identifier)</label>
                    <input
                        id="phone_number"
                        name="phone_number"
                        type="text"
                        value={profile?.phone_number || ""}
                        disabled
                        autoComplete="tel"
                        className="form-input disabled"
                    />
                    <span className="form-help">Phone number cannot be changed.</span>
                </div>

                <div className="form-group">
                    <label htmlFor="display_name">Display Name</label>
                    <input
                        id="display_name"
                        name="display_name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                        autoComplete="name"
                        className="form-input"
                        placeholder="Your display name"
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="email">Registered Email Address</label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        value={profile?.email || email || ""}
                        disabled
                        autoComplete="email"
                        className="form-input disabled"
                    />
                    <span className="form-help">Registered email cannot be changed.</span>
                </div>

                <div className="form-group">
                    <label htmlFor="status_bio">Status Bio</label>
                    <textarea
                        id="status_bio"
                        value={statusBio}
                        onChange={(e) => setStatusBio(e.target.value)}
                        rows="3"
                        className="form-textarea"
                        placeholder="Tell others what you're up to..."
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="system_role">Account Role</label>
                    <input
                        id="system_role"
                        type="text"
                        value={profile?.system_role || "USER"}
                        disabled
                        className="form-input disabled"
                    />
                </div>

                <div className="form-actions">
                    <button
                        type="submit"
                        disabled={isUpdating}
                        className="settings-save-btn"
                    >
                        {isUpdating ? "Saving..." : "Save Changes"}
                    </button>
                </div>
            </form>

            <div className="settings-session-box">
                <div className="settings-session-info">
                    <h4 className="settings-session-heading">🚪 Session & Account</h4>
                    <p className="settings-session-desc">
                        End your current active session on this device.
                    </p>
                </div>
                <button
                    type="button"
                    className="settings-save-btn danger-btn settings-session-logout-btn"
                    onClick={logout}
                    disabled={isLoggingOut}
                >
                    {isLoggingOut ? "Logging out..." : "Log Out"}
                </button>
            </div>
        </SettingsSection>
    );
};

export default ProfileSettings;
