import {
    useState,
} from "react";

import {
    Link,
    useNavigate,
} from "react-router-dom";

import {
    useForgotPasswordMutation,
} from "../../api/authApi";


function ForgotPassword() {

    const navigate =
        useNavigate();


    const [
        forgotPassword,
        {
            isLoading,
        },
    ] = useForgotPasswordMutation();


    const [email, setEmail] =
        useState("");


    const [error, setError] =
        useState("");


    const [success, setSuccess] =
        useState("");


    // ============================================================
    // INPUT CHANGE
    // ============================================================

    const handleChange = (event) => {

        setEmail(
            event.target.value
        );

        setError("");
        setSuccess("");
    };


    // ============================================================
    // VALIDATION
    // ============================================================

    const validateEmail = () => {

        const normalizedEmail =
            email
                .trim()
                .toLowerCase();


        if (!normalizedEmail) {

            setError(
                "Email is required."
            );

            return false;
        }


        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                normalizedEmail
            )
        ) {

            setError(
                "Enter a valid email address."
            );

            return false;
        }


        return true;
    };


    // ============================================================
    // SUBMIT
    // ============================================================

    const handleSubmit = async (event) => {

        event.preventDefault();

        setError("");
        setSuccess("");


        if (!validateEmail()) {
            return;
        }


        const normalizedEmail =
            email
                .trim()
                .toLowerCase();


        try {

            const result =
                await forgotPassword({
                    email:
                        normalizedEmail,
                }).unwrap();


            // Save the email only for this browser tab.
            // It can help us prefill Reset Password later.

            sessionStorage.setItem(
                "passwordResetEmail",
                normalizedEmail
            );


            setSuccess(
                result?.message ||
                "If an account exists for this email, password reset instructions have been sent."
            );


        } catch (err) {

            console.error(
                "Forgot password error:",
                err
            );


            setError(
                err?.data?.message ||
                err?.data?.error ||
                "Unable to process the request. Please try again."
            );
        }
    };


    return (
        <div className="auth-page">

            <div className="auth-card">

                <h1>
                    Forgot Password
                </h1>


                <p>
                    Enter your account email.
                    If an account exists, reset
                    instructions will be sent.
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

                    <div className="form-group">

                        <label htmlFor="email">
                            Email
                        </label>


                        <input
                            id="email"
                            name="email"
                            type="email"
                            value={email}
                            onChange={
                                handleChange
                            }
                            placeholder="you@example.com"
                            autoComplete="email"
                            disabled={
                                isLoading
                            }
                        />

                    </div>


                    <button
                        type="submit"
                        disabled={
                            isLoading
                        }
                    >
                        {
                            isLoading
                                ? "Sending..."
                                : "Send Reset Instructions"
                        }
                    </button>

                </form>


                <div className="auth-footer">
                    <p>
                        Remember your password?{" "}
                        <Link to="/login" className="auth-link">
                            Back to Login
                        </Link>
                    </p>
                </div>


                <p>
                    <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                            navigate(
                                "/reset-password"
                            );
                        }}
                    >
                        I already have a reset link/token
                    </button>
                </p>

            </div>

        </div>
    );
}


export default ForgotPassword;
