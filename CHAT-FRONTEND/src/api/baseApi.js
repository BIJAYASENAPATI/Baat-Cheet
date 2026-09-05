import {
    createApi,
    fetchBaseQuery,
} from "@reduxjs/toolkit/query/react";

import {
    API_URL,
} from "../utils/constants";

import {
    setCredentials,
    updateAccessToken,
    logoutLocal,
} from "../store/slices/authSlice";

import {
    setAccountSuspended,
    setAccountBanned,
    resetModeration,
} from "../store/slices/moderationSlice";

import {
    getModerationRestrictionFromError,
    applyModerationRestriction,
} from "../utils/moderationError";




// ============================================================
// RAW BASE QUERY
// ============================================================

const rawBaseQuery =
    fetchBaseQuery({

        baseUrl: API_URL,

        prepareHeaders: (
            headers,
            {
                getState,
            }
        ) => {

            const accessToken =
                getState()?.auth?.accessToken;


            if (accessToken) {

                headers.set(
                    "authorization",
                    `Bearer ${accessToken}`
                );
            }


            return headers;
        },
    });


// ============================================================
// REFRESH LOCK
// ============================================================
//
// If 5 API requests fail with 401 at the same time,
// we do NOT want 5 refresh requests.
//
// Only one refresh request should run.
// Other requests wait for it.
//

let refreshPromise = null;


// ============================================================
// TOKEN HELPERS
// ============================================================

const getAccessTokenFromResponse =
    (data) => {

        return (
            data?.accessToken ||
            data?.access_token ||
            data?.token ||
            null
        );
    };


const getRefreshTokenFromResponse =
    (data) => {

        return (
            data?.refreshToken ||
            data?.refresh_token ||
            null
        );
    };


// ============================================================
// PUBLIC AUTH ENDPOINTS
// ============================================================
//
// These endpoints should NOT trigger automatic refresh
// when they return an authentication-related error.
//

const publicAuthPaths = [

    "/auth/signup",

    "/auth/login",

    "/auth/verify-email-otp",

    "/auth/resend-email-otp",

    "/auth/reset-password",

    "/auth/refresh",

    "/auth/logout",
];




const getRequestUrl = (args) => {

    if (
        typeof args === "string"
    ) {
        return args;
    }


    return args?.url || "";
};


const shouldSkipRefresh =
    (args) => {

        const url =
            getRequestUrl(args);


        return publicAuthPaths.some(
            (path) =>
                url.startsWith(path)
        );
    };


const moderationSkipPaths = [

    "/auth/signup",

    "/auth/login",

    "/auth/verify-email-otp",

    "/auth/resend-email-otp",

    "/auth/forgot-password",

    "/auth/reset-password",

    "/auth/logout",
];


const shouldSkipModerationHandling = (
    url
) => {

    return moderationSkipPaths.some(
        (path) =>
            url?.startsWith(
                path
            )
    );
};


const handleModerationError = (
    result,
    api,
    requestUrl
) => {

    // ========================================================
    // DON'T GLOBALLY HANDLE PUBLIC AUTH REQUESTS
    // ========================================================

    if (
        shouldSkipModerationHandling(
            requestUrl
        )
    ) {
        return false;
    }


    const restriction =
        getModerationRestrictionFromError(
            result?.error
        );


    if (!restriction) {
        return false;
    }


    return applyModerationRestriction(
        restriction,
        api.dispatch,
        {
            setAccountSuspended,
            setAccountBanned,
        }
    );
};




// ============================================================
// BASE QUERY WITH AUTOMATIC RE-AUTH
// ============================================================

const baseQueryWithReauth =
    async (
        args,
        api,
        extraOptions
    ) => {

        const requestUrl =
            getRequestUrl(args);


        // ----------------------------------------------------
        // FIRST REQUEST
        // ----------------------------------------------------

        let result =
            await rawBaseQuery(
                args,
                api,
                extraOptions
            );


        // ----------------------------------------------------
        // CHECK MODERATION ERRORS (403)
        // ----------------------------------------------------

        handleModerationError(
            result,
            api,
            requestUrl
        );


        // No 401 -> return normally.

        if (
            result?.error?.status !== 401
        ) {

            return result;
        }



        // ----------------------------------------------------
        // DON'T REFRESH PUBLIC AUTH REQUESTS
        // ----------------------------------------------------

        if (
            shouldSkipRefresh(args)
        ) {

            return result;
        }


        const state =
            api.getState();


        const refreshToken =
            state?.auth?.refreshToken;


        // ----------------------------------------------------
        // NO REFRESH TOKEN
        // ----------------------------------------------------

        if (!refreshToken) {

            api.dispatch(
                logoutLocal()
            );

            api.dispatch(
                resetModeration()
            );


            return result;
        }



        // ----------------------------------------------------
        // CREATE ONE REFRESH REQUEST ONLY
        // ----------------------------------------------------

        if (!refreshPromise) {

            refreshPromise =
                (async () => {

                    const refreshResult =
                        await rawBaseQuery(
                            {
                                url:
                                    "/auth/refresh",

                                method:
                                    "POST",

                                body: {
                                    refreshToken,
                                },
                            },

                            api,

                            extraOptions
                        );


                    // ----------------------------------------
                    // REFRESH FAILED
                    // ----------------------------------------

                    if (
                        refreshResult?.error
                    ) {

                        api.dispatch(
                            logoutLocal()
                        );

                        api.dispatch(
                            resetModeration()
                        );


                        return false;
                    }


                    // ----------------------------------------
                    // GET NEW TOKENS
                    // ----------------------------------------

                    const newAccessToken =
                        getAccessTokenFromResponse(
                            refreshResult?.data
                        );


                    const newRefreshToken =
                        getRefreshTokenFromResponse(
                            refreshResult?.data
                        );


                    if (!newAccessToken) {

                        console.error(
                            "Refresh succeeded but no access token was returned.",
                            refreshResult?.data
                        );


                        api.dispatch(
                            logoutLocal()
                        );

                        api.dispatch(
                            resetModeration()
                        );


                        return false;
                    }



                    // ----------------------------------------
                    // REFRESH TOKEN ROTATION
                    // ----------------------------------------

                    if (newRefreshToken) {

                        const currentUser =
                            api
                                .getState()
                                ?.auth
                                ?.user;


                        api.dispatch(
                            setCredentials({
                                user:
                                    currentUser,

                                accessToken:
                                    newAccessToken,

                                refreshToken:
                                    newRefreshToken,
                            })
                        );

                    } else {

                        // Backend only returned a new access token.

                        api.dispatch(
                            updateAccessToken(
                                newAccessToken
                            )
                        );
                    }


                    return true;
                })();


            try {

                const refreshed =
                    await refreshPromise;


                if (!refreshed) {

                    return result;
                }

            } finally {

                refreshPromise = null;
            }

        } else {

            // Another request is already refreshing.
            // Wait for that refresh to finish.

            const refreshed =
                await refreshPromise;


            if (!refreshed) {

                return result;
            }
        }


        // ----------------------------------------------------
        // RETRY ORIGINAL REQUEST
        // ----------------------------------------------------
        //
        // prepareHeaders executes again here and reads the
        // NEW access token from Redux.
        //

        result =
            await rawBaseQuery(
                args,
                api,
                extraOptions
            );


        // ----------------------------------------------------
        // CHECK MODERATION ERRORS ON RETRY (403)
        // ----------------------------------------------------

        handleModerationError(
            result,
            api,
            requestUrl
        );


        return result;
    };



// ============================================================
// API
// ============================================================

export const baseApi =
    createApi({

        reducerPath:
            "api",

        baseQuery:
            baseQueryWithReauth,

        tagTypes: [
            "User",
            "UserSearch",
            "FriendRequest",
            "Chat",
            "Message",
            "Friend",
            "Block",
            "Notification",
            "Report",
            "Warning",
            "Call",
            "AdminUser",
            "AuditLog",
            "PinnedMessages",
            "Contact",
        ],

        endpoints: () => ({}),
    });
