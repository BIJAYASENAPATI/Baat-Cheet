import { useState } from "react";
import "./Login.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";

import { useLoginMutation } from "../../api/authApi";
import { useGetSystemStatusQuery } from "../../api/systemApi";
import { setCredentials } from "../../store/slices/authSlice";
import {
    ACCOUNT_STATUS,
    USER_ROLES,
} from "../../utils/constants";
import {
    setAccountActive,
    setAccountSuspended,
    setAccountBanned,
} from "../../store/slices/moderationSlice";
import {
    getAccountStatusFromUser,
    getModerationDetailsFromUser,
} from "../../utils/moderationHelpers";
import { normalizePhoneNumber } from "../../utils/userIdentity";


function Login() {

    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();

    const [login, { isLoading }] = useLoginMutation();
    const { data: systemStatus } = useGetSystemStatusQuery();

    const [formData, setFormData] = useState({
        identifier: "",
        password: "",
    });

    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [restrictionInfo, setRestrictionInfo] = useState(null);

    const successMessage = location.state?.message || "";


    // ============================================================
    // DATE FORMAT HELPER
    // ============================================================

    const formatRestrictionDate = (value) => {
        if (!value) {
            return null;
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return null;
        }

        return date.toLocaleString();
    };


    // ============================================================
    // INPUT CHANGE
    // ============================================================

    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));

        setError("");
        setRestrictionInfo(null);
        setFieldErrors((previous) => ({
            ...previous,
            [name]: "",
        }));
    };


    // ============================================================
    // FORM VALIDATION
    // ============================================================

    const validateForm = () => {
        const errors = {};

        const identifier = formData.identifier.trim();
        const password = formData.password;

        if (!identifier) {
            errors.identifier = "Email or phone number is required.";
        }

        if (!password) {
            errors.password = "Password is required.";
        }

        setFieldErrors(errors);

        return Object.keys(errors).length === 0;
    };


    // ============================================================
    // SUBMIT LOGIN
    // ============================================================

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setRestrictionInfo(null);

        if (!validateForm()) {
            return;
        }

        let identifier = formData.identifier.trim();
        if (!identifier.includes("@")) {
            identifier = normalizePhoneNumber(identifier);
        }

        try {
            const result = await login({
                identifier,
                password: formData.password,
            }).unwrap();

            const accessToken =
                result?.accessToken ||
                result?.access_token ||
                result?.token;

            const refreshToken =
                result?.refreshToken ||
                result?.refresh_token;

            const user = result?.user;

            if (!accessToken || !user) {
                setError(
                    "Login succeeded but the authentication response was incomplete."
                );
                return;
            }

            const accountStatus = getAccountStatusFromUser(user);
            const { reason, suspendedUntil } = getModerationDetailsFromUser(user);

            // Save authenticated session
            dispatch(
                setCredentials({
                    user,
                    accessToken,
                    refreshToken,
                })
            );

            sessionStorage.removeItem("pendingVerificationEmail");

            // SUSPENDED
            if (accountStatus === ACCOUNT_STATUS.SUSPENDED) {
                dispatch(
                    setAccountSuspended({
                        code: "ACCOUNT_SUSPENDED",
                        message: result?.message || "Your account is suspended.",
                        reason,
                        suspendedUntil,
                    })
                );

                navigate("/account-suspended", { replace: true });
                return;
            }

            // BANNED
            if (accountStatus === ACCOUNT_STATUS.BANNED) {
                dispatch(
                    setAccountBanned({
                        code: "ACCOUNT_BANNED",
                        message: result?.message || "Your account has been banned.",
                        reason,
                    })
                );

                navigate("/account-banned", { replace: true });
                return;
            }

            // ACTIVE
            dispatch(setAccountActive());

            if (user?.system_role === USER_ROLES.SYSTEM_ADMIN) {
                navigate("/admin/dashboard", { replace: true });
                return;
            }

            const fromPath = location.state?.from || "/chats";
            navigate(fromPath, { replace: true });

        } catch (err) {
            console.error("Login error:", err);

            const status = err?.status;
            const data = err?.data || {};
            const code = data?.code;

            // MAINTENANCE MODE (503)
            if (status === 503 || code === "MAINTENANCE_MODE") {
                setError(
                    data?.message || "System is currently under maintenance. Only administrators can access at this time."
                );
                return;
            }

            // EMAIL NOT VERIFIED
            if (status === 403 && code === "EMAIL_NOT_VERIFIED") {
                if (identifier.includes("@")) {
                    sessionStorage.setItem("pendingVerificationEmail", identifier.toLowerCase());
                    navigate("/verify-email", {
                        state: {
                            email: identifier.toLowerCase(),
                            message: data?.message || "Please verify your email before logging in.",
                        },
                    });
                    return;
                }

                setError(
                    data?.message || "Please verify your email before logging in."
                );
                return;
            }

            // ACCOUNT SUSPENDED (Design B - No tokens)
            if (status === 403 && code === "ACCOUNT_SUSPENDED") {
                setRestrictionInfo({
                    type: ACCOUNT_STATUS.SUSPENDED,
                    title: "Account Suspended",
                    message: data?.message || "Your account is currently suspended.",
                    reason: data?.reason || data?.suspension_reason || null,
                    suspendedUntil: data?.suspendedUntil || data?.suspended_until || null,
                    code,
                });
                return;
            }

            // ACCOUNT BANNED (Design B - No tokens)
            if (status === 403 && code === "ACCOUNT_BANNED") {
                setRestrictionInfo({
                    type: ACCOUNT_STATUS.BANNED,
                    title: "Account Banned",
                    message: data?.message || "Your account has been banned.",
                    reason: data?.reason || data?.ban_reason || null,
                    suspendedUntil: null,
                    code,
                });
                return;
            }

            // ALREADY LOGGED IN
            if (code === "ALREADY_LOGGED_IN") {
                setError(
                    data?.error || "You are already logged in on another device/browser. Please logout first before logging in."
                );
                return;
            }

            // GENERIC ERROR
            setError(
                data?.message ||
                data?.error ||
                "Login failed. Please check your credentials and try again."
            );
        }
    };


    // ============================================================
    // UI
    // ============================================================

    return (
        <div className="auth-page">

            <div className="auth-card">

                <h1>
                    Login
                </h1>

                <p>
                    Welcome back to Baat-Cheet
                </p>

                {/* MAINTENANCE MODE BANNER */}
                {systemStatus?.maintenance_mode && (
                    <div className="login-restriction" style={{ borderColor: "#ea580c", backgroundColor: "#fff7ed", marginBottom: "16px" }}>
                        <h3 style={{ color: "#c2410c", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span>🛠️</span> System Maintenance Active
                        </h3>
                        <p style={{ color: "#9a3412" }}>
                            The application is currently undergoing maintenance. Access is temporarily restricted to system administrators.
                        </p>
                    </div>
                )}

                {/* SUCCESS NOTIFICATION */}

                {successMessage && (
                    <div className="auth-success">
                        {successMessage}
                    </div>
                )}


                {/* ERROR NOTIFICATION */}

                {successMessage && !error && (
                    <div className="auth-success" style={{ marginBottom: "16px", padding: "10px 14px", backgroundColor: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0", borderRadius: "6px", fontSize: "0.9rem" }}>
                        {successMessage}
                    </div>
                )}

                {error && (
                    <div className="auth-error">
                        {error}
                    </div>
                )}


                {/* RESTRICTION NOTIFICATION (Design B) */}

                {restrictionInfo && (
                    <div className="login-restriction">

                        <h3>
                            {restrictionInfo.title}
                        </h3>

                        <p>
                            {restrictionInfo.message}
                        </p>

                        {restrictionInfo.reason && (
                            <p>
                                <strong>Reason:</strong>{" "}
                                {restrictionInfo.reason}
                            </p>
                        )}

                        {restrictionInfo.type === ACCOUNT_STATUS.SUSPENDED &&
                            formatRestrictionDate(restrictionInfo.suspendedUntil) && (
                                <p>
                                    <strong>Suspended Until:</strong>{" "}
                                    {formatRestrictionDate(restrictionInfo.suspendedUntil)}
                                </p>
                            )}

                        {restrictionInfo.code && (
                            <p className="restriction-code">
                                Reference: {restrictionInfo.code}
                            </p>
                        )}

                    </div>
                )}


                <form onSubmit={handleSubmit} noValidate>

                    {/* IDENTIFIER FIELD */}

                    <div className="form-group">

                        <label htmlFor="identifier">
                            Email or Phone Number
                        </label>

                        <input
                            id="identifier"
                            name="identifier"
                            type="text"
                            placeholder="you@example.com or 9876543210"
                            value={formData.identifier}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="username"
                        />

                        {fieldErrors.identifier && (
                            <small className="field-error">
                                {fieldErrors.identifier}
                            </small>
                        )}

                    </div>


                    {/* PASSWORD FIELD */}

                    <div className="form-group">

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                            <label htmlFor="password" style={{ marginBottom: 0 }}>
                                Password
                            </label>
                            <Link to="/forgot-password" className="forgot-password-link" style={{ fontSize: "0.85rem", textDecoration: "none", color: "#6366f1", fontWeight: "500" }}>
                                Forgot Password?
                            </Link>
                        </div>

                        <div className="password-input-wrapper">
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter password"
                                value={formData.password}
                                onChange={handleChange}
                                disabled={isLoading}
                                autoComplete="current-password"
                            />

                            <button
                                type="button"
                                className="password-toggle-btn"
                                onClick={() => setShowPassword(!showPassword)}
                                tabIndex={-1}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                    </svg>
                                ) : (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                    </svg>
                                )}
                            </button>
                        </div>

                        {fieldErrors.password && (
                            <small className="field-error">
                                {fieldErrors.password}
                            </small>
                        )}

                    </div>


                    <button
                        type="submit"
                        disabled={isLoading}
                    >
                        {isLoading ? "Logging in..." : "Login"}
                    </button>

                </form>


                <div style={{ marginTop: "20px", display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" }}>
                    <p style={{ margin: 0 }}>
                        Don't have an account?{" "}
                        <Link to="/signup">
                            Create Account
                        </Link>
                    </p>
                </div>

            </div>

        </div>
    );
}


export default Login;
