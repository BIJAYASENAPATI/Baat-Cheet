import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
    useVerifyEmailOtpMutation,
    useResendEmailOtpMutation,
} from "../../api/authApi";


function VerifyEmail() {

    const location = useLocation();
    const navigate = useNavigate();

    const initialEmail =
        location.state?.email ||
        sessionStorage.getItem("pendingVerificationEmail") ||
        "";

    const initialOtp = location.state?.otp ? String(location.state.otp) : "";
    const isFromLogin = Boolean(location.state?.message?.includes("before logging in"));

    const [email, setEmail] = useState(initialEmail);
    const [otp, setOtp] = useState(initialOtp);

    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState(
        isFromLogin
            ? "Your account was found, but your email is not verified yet. Please click 'Send Verification OTP' below."
            : location.state?.message || ""
    );
    const [otpError, setOtpError] = useState("");

    const [timer, setTimer] = useState(isFromLogin ? 0 : 60);
    const [otpSent, setOtpSent] = useState(!isFromLogin);

    const [verifyEmailOtp, { isLoading: isVerifying }] =
        useVerifyEmailOtpMutation();

    const [resendEmailOtp, { isLoading: isResending }] =
        useResendEmailOtpMutation();


    // ============================================================
    // 60-SECOND COOLDOWN TIMER
    // ============================================================

    useEffect(() => {
        let interval = null;

        if (timer > 0) {
            interval = setInterval(() => {
                setTimer((previous) => previous - 1);
            }, 1000);
        } else {
            clearInterval(interval);
        }

        return () => clearInterval(interval);
    }, [timer]);


    // ============================================================
    // OTP INPUT CHANGE
    // ============================================================

    const handleOtpChange = (event) => {
        const value = event.target.value.trim();

        // Allow numbers only up to 6 digits
        if (/^\d{0,6}$/.test(value)) {
            setOtp(value);
            setOtpError("");
            setError("");
        }
    };


    // ============================================================
    // VERIFY OTP SUBMIT
    // ============================================================

    const handleVerify = async (event) => {
        event.preventDefault();

        setError("");
        setOtpError("");

        const cleanEmail = email.trim().toLowerCase();
        const cleanOtp = otp.trim();

        if (!cleanEmail) {
            setError("Email address is missing. Please enter your email.");
            return;
        }

        if (!cleanOtp) {
            setOtpError("OTP is required.");
            return;
        }

        if (cleanOtp.length !== 6) {
            setOtpError("OTP must be exactly 6 digits.");
            return;
        }

        try {
            const result = await verifyEmailOtp({
                email: cleanEmail,
                otp: cleanOtp,
            }).unwrap();

            console.log("OTP verification successful:", result);

            // Clean up session storage
            sessionStorage.removeItem("pendingVerificationEmail");

            // Navigate to login with success message
            navigate("/login", {
                state: {
                    message:
                        result?.message ||
                        "Email verified successfully. You can now log in.",
                },
            });
        } catch (err) {
            console.error("OTP verification error:", err);

            const message =
                err?.data?.error ||
                err?.data?.message ||
                "Failed to verify OTP. Please try again.";

            setError(message);
        }
    };


    // ============================================================
    // RESEND OTP SUBMIT
    // ============================================================

    const handleResend = async () => {
        if (timer > 0 || isResending) return;

        setError("");
        setSuccessMessage("");
        setOtpError("");

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail) {
            setError("Please enter a valid email address to resend OTP.");
            return;
        }

        // Start 60-second cooldown immediately so user cannot spam
        setTimer(60);
        setOtpSent(true);

        try {
            const result = await resendEmailOtp({
                email: cleanEmail,
            }).unwrap();

            console.log("Resend OTP successful:", result);

            if (result?.otp) {
                setOtp(String(result.otp));
                setSuccessMessage(`Verification code generated: ${result.otp}. Click 'Verify OTP' to activate.`);
            } else {
                setSuccessMessage(
                    result?.message ||
                    "A new verification OTP has been sent to your email. Please check your inbox and spam folder."
                );
            }
        } catch (err) {
            console.error("Resend OTP error:", err);

            if (err?.data?.retry_after) {
                setTimer(err.data.retry_after);
            }

            const errorText = err?.data?.error;
            const detailText = err?.data?.message;
            let message = "";
            if (errorText && detailText && errorText !== detailText) {
                message = `${errorText} ${detailText}`;
            } else {
                message = detailText || errorText || "Unable to resend OTP. Please try again.";
            }

            setError(message);
        }
    };


    // ============================================================
    // UI
    // ============================================================

    return (
        <div className="auth-page">

            <div className="auth-card">

                <h1>
                    Verify Email
                </h1>

                <p>
                    Enter the 6-digit code sent to your email
                </p>


                {/* GLOBAL MESSAGES */}

                {error && (
                    <div className="auth-error">
                        {error}
                    </div>
                )}

                {successMessage && (
                    <div className="auth-success" style={{ marginBottom: "16px", padding: "10px", border: "1px solid #28a745", borderRadius: "6px", color: "#155724", background: "#d4edda" }}>
                        {successMessage}
                    </div>
                )}


                <form onSubmit={handleVerify} noValidate>

                    {/* EMAIL FIELD */}

                    <div className="form-group">
                        <label htmlFor="email">
                            Email Address
                        </label>

                        <input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setError("");
                            }}
                            autoComplete="email"
                            disabled={isVerifying || isResending}
                        />
                    </div>


                    {/* OTP FIELD */}

                    <div className="form-group">
                        <label htmlFor="otp">
                            6-Digit Verification Code
                        </label>

                        <input
                            id="otp"
                            name="otp"
                            type="text"
                            inputMode="numeric"
                            placeholder="123456"
                            maxLength={6}
                            value={otp}
                            onChange={handleOtpChange}
                            disabled={isVerifying}
                            autoComplete="one-time-code"
                        />

                        {otpError && (
                            <small className="field-error">
                                {otpError}
                            </small>
                        )}
                    </div>


                    {/* VERIFY BUTTON */}

                    <button
                        type="submit"
                        disabled={isVerifying || otp.length !== 6}
                    >
                        {isVerifying ? "Verifying..." : "Verify OTP"}
                    </button>

                </form>


                {/* RESEND OTP ACTION */}
                <div style={{ marginTop: "20px", textAlign: "center" }}>
                    <p style={{ margin: "0 0 8px 0", color: "#64748b", fontSize: "0.9rem" }}>
                        {otpSent ? "Didn't receive the code? Check your Spam folder or" : "Need a verification code?"}
                    </p>

                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={isResending || timer > 0}
                        style={{
                            background: "none",
                            border: "none",
                            color: timer > 0 ? "#94a3b8" : "#2563eb",
                            fontWeight: "600",
                            cursor: timer > 0 ? "not-allowed" : "pointer",
                            padding: "4px 8px",
                            textDecoration: timer > 0 ? "none" : "underline",
                            fontSize: "0.92rem",
                        }}
                    >
                        {timer > 0
                            ? `Resend OTP in ${timer}s`
                            : isResending
                            ? "Sending OTP..."
                            : otpSent
                            ? "Resend OTP"
                            : "Send Verification OTP"}
                    </button>
                </div>


                <div style={{ marginTop: "24px", textAlign: "center" }}>
                    <Link to="/signup">
                        Back to Signup
                    </Link>
                </div>

            </div>

        </div>
    );
}


export default VerifyEmail;
