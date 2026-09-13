import {
    useState,
} from "react";

import {
    Link,
    useLocation,
    useNavigate,
} from "react-router-dom";

import {
    useResetPasswordMutation,
} from "../../api/authApi";


function ResetPassword() {

    const navigate =
        useNavigate();

    const location =
        useLocation();


    const [
        resetPassword,
        {
            isLoading,
        },
    ] = useResetPasswordMutation();


    // ============================================================
    // READ TOKEN FROM URL
    // ============================================================

    const searchParams =
        new URLSearchParams(
            location.search
        );


    const token =
        searchParams.get("token");


    const email =
        sessionStorage.getItem(
            "passwordResetEmail"
        );


    // ============================================================
    // STATE
    // ============================================================

    const [formData, setFormData] =
        useState({
            password: "",
            confirmPassword: "",
        });

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [fieldErrors, setFieldErrors] =
        useState({});

    const [error, setError] =
        useState("");

    const [success, setSuccess] =
        useState("");


    // ============================================================
    // INPUT CHANGE
    // ============================================================

    const handleChange = (event) => {

        const {
            name,
            value,
        } = event.target;


        setFormData(
            (previous) => ({
                ...previous,
                [name]: value,
            })
        );


        setError("");


        setFieldErrors(
            (previous) => ({
                ...previous,
                [name]: "",
            })
        );
    };


    // ============================================================
    // VALIDATION
    // ============================================================

    const validateForm = () => {

        const errors = {};


        if (!formData.password) {

            errors.password =
                "New password is required.";

        } else if (
            formData.password.length < 8
        ) {

            errors.password =
                "Password must contain at least 8 characters.";
        }


        if (!formData.confirmPassword) {

            errors.confirmPassword =
                "Confirm your new password.";

        } else if (
            formData.password !==
            formData.confirmPassword
        ) {

            errors.confirmPassword =
                "Passwords do not match.";
        }


        setFieldErrors(
            errors
        );


        return (
            Object.keys(errors).length === 0
        );
    };


    // ============================================================
    // RESET PASSWORD
    // ============================================================

    const handleSubmit =
        async (event) => {

            event.preventDefault();

            setError("");
            setSuccess("");


            if (!token) {

                setError(
                    "Password reset token is missing. Please request a new reset link."
                );

                return;
            }


            if (!validateForm()) {
                return;
            }


            try {

                const result =
                    await resetPassword({

                        token,

                        newPassword:
                            formData.password,

                    }).unwrap();



                sessionStorage.removeItem(
                    "passwordResetEmail"
                );


                setSuccess(
                    result?.message ||
                    "Password reset successfully."
                );


                setFormData({
                    password: "",
                    confirmPassword: "",
                });


                setTimeout(() => {

                    navigate(
                        "/login",
                        {
                            replace: true,

                            state: {
                                message:
                                    "Password reset successfully. Please log in with your new password.",
                            },
                        }
                    );

                }, 1200);


            } catch (err) {

                console.error(
                    "Reset password error:",
                    err
                );

                if (err?.status === "FETCH_ERROR") {
                    setError(
                        "Cannot connect to backend server. Please make sure your phone and PC are on the same Wi-Fi network."
                    );
                    return;
                }

                const code =
                    err?.data?.code;

                if (
                    code ===
                    "RESET_TOKEN_EXPIRED"
                ) {

                    setError(
                        "This password reset link has expired. Please request a new reset link."
                    );

                    return;
                }

                if (
                    code ===
                    "INVALID_RESET_TOKEN"
                ) {

                    setError(
                        "This password reset link is invalid or already used. Please request a new reset link."
                    );

                    return;
                }

                const detailsMsg = err?.data?.details?.[0]?.message;

                setError(
                    detailsMsg ||
                    err?.data?.error ||
                    err?.data?.message ||
                    "Unable to reset password. Please check your password strength or request a new reset link."
                );
            }
        };


    // ============================================================
    // TOKEN MISSING
    // ============================================================

    if (!token) {

        return (
            <div className="auth-page">

                <div className="auth-card">

                    <h1>
                        Reset Password
                    </h1>


                    <div className="auth-error">

                        Password reset token is
                        missing or invalid.

                    </div>


                    <p>
                        Request a new password
                        reset link.
                    </p>


                    <Link to="/forgot-password" className="auth-link">
                        Forgot Password
                    </Link>


                    <p>
                        <Link to="/login" className="auth-link">
                            Back to Login
                        </Link>
                    </p>

                </div>

            </div>
        );
    }


    // ============================================================
    // UI
    // ============================================================

    return (
        <div className="auth-page">

            <div className="auth-card">

                <h1>
                    Reset Password
                </h1>


                {
                    email &&
                    (
                        <p>
                            Reset password for{" "}
                            <strong>
                                {email}
                            </strong>
                        </p>
                    )
                }


                <p>
                    Enter your new password.
                </p>


                {
                    success &&
                    (
                        <div className="auth-success">
                            {success}
                        </div>
                    )
                }


                {
                    error &&
                    (
                        <div className="auth-error">
                            {error}
                        </div>
                    )
                }


                <form
                    onSubmit={handleSubmit}
                    noValidate
                >

                    {/* NEW PASSWORD */}

                    <div className="form-group">

                        <label htmlFor="password">
                            New Password
                        </label>

                        <div className="password-input-wrapper">
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                value={
                                    formData.password
                                }
                                onChange={
                                    handleChange
                                }
                                placeholder="Enter new password (min 8 characters)"
                                autoComplete="new-password"
                                disabled={
                                    isLoading
                                }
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


                        {
                            fieldErrors.password &&
                            (
                                <small className="field-error">
                                    {
                                        fieldErrors.password
                                    }
                                </small>
                            )
                        }

                    </div>


                    {/* CONFIRM PASSWORD */}

                    <div className="form-group">

                        <label htmlFor="confirmPassword">
                            Confirm New Password
                        </label>

                        <div className="password-input-wrapper">
                            <input
                                id="confirmPassword"
                                name="confirmPassword"
                                type={showConfirmPassword ? "text" : "password"}
                                value={
                                    formData.confirmPassword
                                }
                                onChange={
                                    handleChange
                                }
                                placeholder="Confirm new password"
                                autoComplete="new-password"
                                disabled={
                                    isLoading
                                }
                            />

                            <button
                                type="button"
                                className="password-toggle-btn"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                tabIndex={-1}
                                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            >
                                {showConfirmPassword ? (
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


                        {
                            fieldErrors.confirmPassword &&
                            (
                                <small className="field-error">
                                    {
                                        fieldErrors.confirmPassword
                                    }
                                </small>
                            )
                        }

                    </div>


                    <button
                        type="submit"
                        disabled={
                            isLoading
                        }
                    >
                        {
                            isLoading
                                ? "Resetting..."
                                : "Reset Password"
                        }
                    </button>

                </form>


                <div className="auth-footer">
                    <p>
                        <Link to="/login" className="auth-link">
                            Back to Login
                        </Link>
                    </p>
                </div>

            </div>

        </div>
    );
}


export default ResetPassword;
