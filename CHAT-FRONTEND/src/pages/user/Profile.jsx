import React, { useState, useEffect, useRef } from "react";
import "./Profile.css";
import { useDispatch } from "react-redux";
import {
    useGetMyProfileQuery,
    useUpdateMyProfileMutation,
    useUploadProfileAvatarMutation,
} from "../../api/userApi";
import { extractUserFromResponse } from "../../utils/userHelpers";
import { syncUserFromResponse } from "../../utils/syncUser";
import { useLogout } from "../../hooks/useLogout";

function Profile() {
    const dispatch = useDispatch();
    const avatarInputRef = useRef(null);
    const { logout, isLoggingOut } = useLogout();

    const { data, isLoading, isFetching, isError, error, refetch } = useGetMyProfileQuery();
    const [updateMyProfile, { isLoading: isUpdating }] = useUpdateMyProfileMutation();
    const [uploadProfileAvatar, { isLoading: isUploadingAvatar }] = useUploadProfileAvatarMutation();

    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        display_name: "",
        status_bio: "",
    });
    const [avatarError, setAvatarError] = useState("");
    const [avatarSuccess, setAvatarSuccess] = useState("");
    const [formError, setFormError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const user = extractUserFromResponse(data);

    useEffect(() => {
        if (!user) return;
        setFormData({
            display_name: user?.display_name || "",
            status_bio: user?.status_bio || "Hey there! I am using Chat",
        });
    }, [user?.display_name, user?.status_bio]);

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        setAvatarError("");
        setAvatarSuccess("");
        if (!file) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
            setAvatarError("Only JPG, PNG, and WebP images are allowed.");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setAvatarError("Image size must not exceed 5 MB.");
            return;
        }

        const bodyData = new FormData();
        bodyData.append("avatar", file);

        try {
            const response = await uploadProfileAvatar(bodyData).unwrap();
            syncUserFromResponse(response, dispatch);
            setAvatarSuccess("Profile photo updated successfully.");
            refetch();
        } catch (err) {
            setAvatarError(err?.data?.message || err?.data?.error || "Unable to upload profile photo.");
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setFormError("");
        setSuccessMessage("");

        const nameToSave = formData.display_name.trim();
        const bioToSave = formData.status_bio.trim();

        if (!nameToSave || nameToSave.length < 2) {
            setFormError("Display name must be at least 2 characters.");
            return;
        }

        try {
            const response = await updateMyProfile({
                display_name: nameToSave,
                status_bio: bioToSave,
            }).unwrap();

            syncUserFromResponse(response, dispatch);
            setSuccessMessage("Profile updated successfully.");
            setIsEditing(false);
            refetch();
        } catch (err) {
            setFormError(err?.data?.message || err?.data?.error || "Unable to update profile.");
        }
    };

    if (isLoading) {
        return (
            <div className="profile-page-state">
                <div className="profile-loader" />
                <p>Loading profile...</p>
            </div>
        );
    }

    if (isError && !user) {
        return (
            <div className="profile-page-state">
                <h2>Unable to load profile</h2>
                <p>{error?.data?.message || error?.data?.error || "Something went wrong."}</p>
                <button type="button" className="profile-retry-button" onClick={refetch}>
                    Try Again
                </button>
            </div>
        );
    }

    const displayName = user?.display_name || user?.username || "User";
    const avatarLetter = displayName.charAt(0).toUpperCase() || "U";
    const role = user?.system_role || user?.role || "USER";
    const accountStatus = user?.account_status || user?.accountStatus || "ACTIVE";

    return (
        <div className="profile-page-container">
            {/* Header Bar */}
            <div className="profile-header-bar">
                {/* Left: Avatar + Display Name + ACTIVE Badge */}
                <div className="profile-header-left">
                    <label className="profile-header-avatar-clickable" title="Click to change photo">
                        <div className="profile-header-avatar-wrapper">
                            {user?.avatar_url ? (
                                <img src={user.avatar_url} alt={displayName} className="profile-avatar-img" crossOrigin="anonymous" referrerPolicy="no-referrer" />
                            ) : (
                                <div className="profile-avatar-placeholder">{avatarLetter}</div>
                            )}
                            <div className="profile-avatar-overlay">
                                <span>{isUploadingAvatar ? "⏳" : "📷"}</span>
                            </div>
                        </div>
                        <input
                            ref={avatarInputRef}
                            id="profile-avatar-file-input"
                            name="profileAvatarFile"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarChange}
                            disabled={isUploadingAvatar}
                            hidden
                        />
                    </label>

                    <div className="profile-header-titles">
                        <h1 className="profile-title">{displayName}</h1>
                        <div className="profile-header-status">
                            <span className={`profile-badge status ${String(accountStatus).toLowerCase()}`}>{accountStatus}</span>
                        </div>
                    </div>
                </div>

                {/* Center: View and manage your account details */}
                <div className="profile-header-center">
                    <p className="profile-header-desc">View and manage your account details</p>
                </div>

                {/* Right: Edit Profile & Logout Action Buttons */}
                <div className="profile-header-right">
                    {!isEditing ? (
                        <div className="profile-header-actions">
                            <button type="button" className="profile-action-btn edit" onClick={() => setIsEditing(true)}>
                                ✏️ Edit Profile
                            </button>
                            <button
                                type="button"
                                className="profile-action-btn logout"
                                onClick={logout}
                                disabled={isLoggingOut}
                                title="Log out of your account"
                            >
                                🚪 {isLoggingOut ? "Logging out..." : "Logout"}
                            </button>
                        </div>
                    ) : (
                        <div className="profile-header-actions">
                            <button type="button" className="profile-action-btn cancel" onClick={() => setIsEditing(false)}>
                                Cancel
                            </button>
                            <button type="button" className="profile-action-btn save" onClick={handleSave} disabled={isUpdating}>
                                {isUpdating ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            <div className="profile-main-content">
                {/* Notification Alerts */}
                {avatarError && <div className="profile-alert error">⚠️ {avatarError}</div>}
                {avatarSuccess && <div className="profile-alert success">✅ {avatarSuccess}</div>}
                {formError && <div className="profile-alert error">⚠️ {formError}</div>}
                {successMessage && <div className="profile-alert success">✅ {successMessage}</div>}

                {/* Main Account Details Grid / Form */}
                <div className="profile-details-section">
                    <h3 className="profile-section-heading">Account Details</h3>

                    {isEditing ? (
                        <form onSubmit={handleSave} className="profile-form">
                            <div className="profile-form-field">
                                <label htmlFor="display_name">Display Name</label>
                                <input
                                    id="display_name"
                                    name="displayName"
                                    type="text"
                                    value={formData.display_name}
                                    onChange={(e) => setFormData((p) => ({ ...p, display_name: e.target.value }))}
                                    required
                                />
                            </div>

                            <div className="profile-form-field">
                                <label htmlFor="status_bio">Status Bio</label>
                                <textarea
                                    id="status_bio"
                                    name="statusBio"
                                    rows="3"
                                    value={formData.status_bio}
                                    onChange={(e) => setFormData((p) => ({ ...p, status_bio: e.target.value }))}
                                    placeholder="Tell others what you're up to..."
                                />
                            </div>

                            <div className="profile-form-field">
                                <label htmlFor="profile-disabled-phone">Registered Phone Number</label>
                                <input id="profile-disabled-phone" name="disabledPhone" type="text" value={user?.phone_number || "-"} disabled className="disabled-input" />
                                <small className="field-help">Phone number cannot be changed.</small>
                            </div>

                            <div className="profile-form-field">
                                <label htmlFor="profile-disabled-email">Registered Email Address</label>
                                <input id="profile-disabled-email" name="disabledEmail" type="text" value={user?.email || "-"} disabled className="disabled-input" />
                                <small className="field-help">Email address cannot be changed.</small>
                            </div>
                        </form>
                    ) : (
                        <div className="profile-grid">
                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">👤</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Display Name</span>
                                    <span className="profile-grid-value">{displayName}</span>
                                </div>
                            </div>

                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">💬</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Status Bio</span>
                                    <span className="profile-grid-value">{user?.status_bio || "Hey there! I am using Chat"}</span>
                                </div>
                            </div>

                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">📱</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Phone Number</span>
                                    <span className="profile-grid-value">{user?.phone_number || "-"}</span>
                                </div>
                            </div>

                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">✉️</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Registered Email</span>
                                    <span className="profile-grid-value">{user?.email || "-"}</span>
                                </div>
                            </div>

                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">🛡️</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Account Role</span>
                                    <span className="profile-grid-value">{role}</span>
                                </div>
                            </div>

                            <div className="profile-grid-card">
                                <span className="profile-grid-icon">✅</span>
                                <div className="profile-grid-text">
                                    <span className="profile-grid-label">Email Verification</span>
                                    <span className="profile-grid-value verified">Verified ✓</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Account & Session Section */}
                <div className="profile-details-section profile-session-section">
                    <h3 className="profile-section-heading">Session & Security</h3>
                    <div className="profile-session-card">
                        <div className="profile-session-info">
                            <div className="profile-session-title">
                                <span className="profile-session-icon">🚪</span>
                                <h4>Log Out of Baat-Cheet</h4>
                            </div>
                            <p className="profile-session-desc">
                                End your active session on this device. Your data and messages remain securely stored.
                            </p>
                        </div>
                        <button
                            type="button"
                            className="profile-logout-btn"
                            onClick={logout}
                            disabled={isLoggingOut}
                            title="Log out of your account"
                        >
                            {isLoggingOut ? "Logging out..." : "Log Out"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Profile;
