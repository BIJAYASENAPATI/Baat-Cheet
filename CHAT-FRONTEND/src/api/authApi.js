import { baseApi } from "./baseApi";


export const authApi = baseApi.injectEndpoints({

    endpoints: (builder) => ({

        // ============================================================
        // SIGNUP
        signup: builder.mutation({
            query: (body) => ({
                url: "/auth/signup",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // VERIFY EMAIL OTP
        verifyEmailOtp: builder.mutation({
            query: (body) => ({
                url: "/auth/verify-email-otp",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // RESEND EMAIL OTP
        resendEmailOtp: builder.mutation({
            query: (body) => ({
                url: "/auth/resend-email-otp",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // LOGIN
        login: builder.mutation({
            query: (body) => ({
                url: "/auth/login",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // REFRESH TOKEN
        refreshToken: builder.mutation({
            query: (body) => ({
                url: "/auth/refresh",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // LOGOUT
        logout: builder.mutation({
            query: (body) => ({
                url: "/auth/logout",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // LOGOUT ALL
        logoutAll: builder.mutation({
            query: () => ({
                url: "/auth/logout-all",
                method: "POST",
            }),
        }),


        // ============================================================
        // FORGOT PASSWORD
        forgotPassword: builder.mutation({
            query: (body) => ({
                url: "/auth/forgot-password",
                method: "POST",
                body,
            }),
        }),


        // ============================================================
        // RESET PASSWORD
        resetPassword: builder.mutation({
            query: (body) => ({
                url: "/auth/reset-password",
                method: "POST",
                body,
            }),
        }),

        // ============================================================
        // CHANGE PASSWORD
        changePassword: builder.mutation({
            query: ({ currentPassword, newPassword }) => ({
                url: "/auth/change-password",
                method: "PUT",
                body: {
                    currentPassword,
                    newPassword,
                },
            }),
        }),

    }),

});


export const {

    useSignupMutation,

    useVerifyEmailOtpMutation,

    useResendEmailOtpMutation,

    useLoginMutation,

    useRefreshTokenMutation,

    useLogoutMutation,

    useLogoutAllMutation,

    useForgotPasswordMutation,

    useResetPasswordMutation,

    useChangePasswordMutation,

} = authApi;
