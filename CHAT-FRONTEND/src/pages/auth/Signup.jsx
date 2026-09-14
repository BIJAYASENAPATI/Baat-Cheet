import { useState } from "react";
import "./Signup.css";
import { Link, useNavigate } from "react-router-dom";

import { useSignupMutation } from "../../api/authApi";
import { normalizePhoneNumber } from "../../utils/userIdentity";


function Signup() {

    const navigate = useNavigate();

    const [signup, {
        isLoading,
    }] = useSignupMutation();


    const [formData, setFormData] = useState({
        phone_number: "",
        display_name: "",
        email: "",
        password: "",
        confirmPassword: "",
    });


    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});


    // ============================================================
    // INPUT CHANGE
    // ============================================================

    const handleChange = (event) => {

        const {
            name,
            value,
        } = event.target;


        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));


        setError("");

        setFieldErrors((previous) => ({
            ...previous,
            [name]: "",
        }));
    };


    // ============================================================
    // FRONTEND VALIDATION
    // ============================================================

    const validateForm = () => {

        const errors = {};


        const phone =
            normalizePhoneNumber(formData.phone_number.trim());

        const displayName =
            formData.display_name.trim();

        const email =
            formData.email.trim();

        const password =
            formData.password;


        if (!phone) {

            errors.phone_number =
                "Phone number is required.";

        } else if (
            !/^\+[1-9]\d{7,14}$/.test(phone)
        ) {

            errors.phone_number =
                "Enter a valid 10-digit mobile number.";
        }


        if (!displayName) {

            errors.display_name =
                "Display name is required.";

        } else if (displayName.length < 2) {

            errors.display_name =
                "Display name must contain at least 2 characters.";
        }


        if (!email) {

            errors.email =
                "Email is required.";

        } else if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {

            errors.email =
                "Enter a valid email address.";
        }


        if (!password) {

            errors.password =
                "Password is required.";

        } else if (password.length < 8) {

            errors.password =
                "Password must contain at least 8 characters.";
        }


        if (!formData.confirmPassword) {

            errors.confirmPassword =
                "Confirm your password.";

        } else if (
            password !==
            formData.confirmPassword
        ) {

            errors.confirmPassword =
                "Passwords do not match.";
        }


        setFieldErrors(errors);


        return (
            Object.keys(errors).length === 0
        );
    };


    // ============================================================
    // SIGNUP
    // ============================================================

    const handleSubmit = async (event) => {

        event.preventDefault();

        setError("");


        if (!validateForm()) {
            return;
        }


        try {

            const payload = {

                phone_number:
                    normalizePhoneNumber(formData.phone_number.trim()),

                display_name:
                    formData.display_name.trim(),

                email:
                    formData.email
                        .trim()
                        .toLowerCase(),

                password:
                    formData.password,
            };


            const result =
                await signup(payload).unwrap();


            sessionStorage.setItem(
                "pendingVerificationEmail",
                payload.email
            );


            console.log(
                "Signup successful:",
                result
            );


            // Do NOT store the password.
            // Only pass the email needed by VerifyEmail.

            navigate(
                "/verify-email",
                {
                    state: {
                        email:
                            payload.email,

                        message:
                            result?.message ||
                            "Account created. A verification code has been sent to your email.",
                    },
                }
            );

        } catch (err) {
            console.error("Signup error:", err);

            const status = err?.status;
            const data = err?.data;

            let message = "";
            if (typeof data?.error === "string") {
                message = data.error;
            } else if (typeof data?.message === "string") {
                message = data.message;
            } else if (typeof data === "string") {
                message = data;
            } else if (typeof err?.error === "string") {
                message = err.error;
            } else if (typeof err?.message === "string") {
                message = err.message;
            }

            if (status === 409) {
                if (message.toLowerCase().includes("phone")) {
                    message = "This phone number is already registered. Please login instead.";
                    setFieldErrors((prev) => ({ ...prev, phone_number: "Already registered" }));
                } else if (message.toLowerCase().includes("email")) {
                    message = "This email is already registered. Please login instead.";
                    setFieldErrors((prev) => ({ ...prev, email: "Already registered" }));
                } else {
                    message = "An account with this phone number or email already exists. Please login instead.";
                }
            } else if (!message) {
                message = "Unable to create account. Please try again.";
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

                <div className="auth-header">
                    <h1>Create Account</h1>
                    <p>Join Baat-Cheet</p>
                </div>


                {error && (
                    <div className="auth-error">
                        {error}
                    </div>
                )}


                <form
                    onSubmit={handleSubmit}
                    noValidate
                >

                    {/* DISPLAY NAME */}

                    <div className="form-group">

                        <label htmlFor="display_name">
                            Display Name
                        </label>

                        <input
                            id="display_name"
                            name="display_name"
                            type="text"
                            placeholder="Enter your name"
                            value={
                                formData.display_name
                            }
                            onChange={
                                handleChange
                            }
                            disabled={
                                isLoading
                            }
                            autoComplete="name"
                        />

                        {
                            fieldErrors.display_name &&
                            (
                                <small className="field-error">
                                    {
                                        fieldErrors.display_name
                                    }
                                </small>
                            )
                        }

                    </div>


                    {/* PHONE */}

                    <div className="form-group">

                        <label htmlFor="phone_number">
                            Phone Number
                        </label>

                        <input
                            id="phone_number"
                            name="phone_number"
                            type="tel"
                            placeholder="9876543210"
                            value={
                                formData.phone_number
                            }
                            onChange={
                                handleChange
                            }
                            disabled={
                                isLoading
                            }
                            autoComplete="tel"
                        />

                        {
                            fieldErrors.phone_number &&
                            (
                                <small className="field-error">
                                    {
                                        fieldErrors.phone_number
                                    }
                                </small>
                            )
                        }

                    </div>


                    {/* EMAIL */}

                    <div className="form-group">

                        <label htmlFor="email">
                            Email
                        </label>

                        <input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="you@example.com"
                            value={
                                formData.email
                            }
                            onChange={
                                handleChange
                            }
                            disabled={
                                isLoading
                            }
                            autoComplete="email"
                        />

                        {
                            fieldErrors.email &&
                            (
                                <small className="field-error">
                                    {
                                        fieldErrors.email
                                    }
                                </small>
                            )
                        }

                    </div>


                    {/* PASSWORD */}

                    <div className="form-group">

                        <label htmlFor="password">
                            Password
                        </label>

                        <div className="password-input-wrapper">
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                placeholder="Create password (min 8 characters)"
                                value={
                                    formData.password
                                }
                                onChange={
                                    handleChange
                                }
                                disabled={
                                    isLoading
                                }
                                autoComplete="new-password"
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
                            Confirm Password
                        </label>

                        <div className="password-input-wrapper">
                            <input
                                id="confirmPassword"
                                name="confirmPassword"
                                type={showConfirmPassword ? "text" : "password"}
                                placeholder="Confirm password"
                                value={
                                    formData.confirmPassword
                                }
                                onChange={
                                    handleChange
                                }
                                disabled={
                                    isLoading
                                }
                                autoComplete="new-password"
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
                        disabled={isLoading}
                    >
                        {
                            isLoading
                                ? "Creating account..."
                                : "Create Account"
                        }
                    </button>

                </form>


                <div className="auth-footer">
                    <p>
                        Already have an account?{" "}
                        <Link to="/login" className="auth-link">
                            Login
                        </Link>
                    </p>
                </div>

            </div>

        </div>
    );
}


export default Signup;
