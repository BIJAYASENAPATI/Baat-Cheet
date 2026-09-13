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
const isTokenExpired = (token) => {
    if (!token || typeof token !== "string") return false;
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return false;
        const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
        if (!payload.exp) return false;
        // Expired if current time >= exp (with 10s grace buffer)
        return Date.now() >= (payload.exp * 1000) - 10000;
    } catch {
        return false;
    }
};

const performSilentRefresh = async (api, extraOptions) => {
    const state = api.getState();
    const refreshToken = state?.auth?.refreshToken;
    if (!refreshToken) {
        api.dispatch(logoutLocal());
        api.dispatch(resetModeration());
        return false;
    }

    if (!refreshPromise) {
        refreshPromise = (async () => {
            const refreshResult = await rawBaseQuery(
                {
                    url: "/auth/refresh",
                    method: "POST",
                    body: {
                        refreshToken,
                    },
                },
                api,
                extraOptions
            );

            if (refreshResult?.error) {
                api.dispatch(logoutLocal());
                api.dispatch(resetModeration());
                return false;
            }

            const newAccessToken = getAccessTokenFromResponse(refreshResult?.data);
            const newRefreshToken = getRefreshTokenFromResponse(refreshResult?.data);

            if (!newAccessToken) {
                api.dispatch(logoutLocal());
                api.dispatch(resetModeration());
                return false;
            }

            if (newRefreshToken) {
                const currentUser = api.getState()?.auth?.user;
                api.dispatch(
                    setCredentials({
                        user: currentUser,
                        accessToken: newAccessToken,
                        refreshToken: newRefreshToken,
                    })
                );
            } else {
                api.dispatch(updateAccessToken(newAccessToken));
            }

            return true;
        })();
    }

    try {
        return await refreshPromise;
    } finally {
        refreshPromise = null;
    }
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
        // PROACTIVE REFRESH (avoids 401 console error on expired token)
        // ----------------------------------------------------
        if (!shouldSkipRefresh(args)) {
            const state = api.getState();
            const currentAccessToken = state?.auth?.accessToken;
            const currentRefreshToken = state?.auth?.refreshToken;
            if (currentAccessToken && currentRefreshToken && isTokenExpired(currentAccessToken)) {
                await performSilentRefresh(api, extraOptions);
            }
        }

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
        if (result?.error?.status !== 401) {
            return result;
        }

        // ----------------------------------------------------
        // DON'T REFRESH PUBLIC AUTH REQUESTS
        // ----------------------------------------------------

        if (shouldSkipRefresh(args)) {
            return result;
        }

        // ----------------------------------------------------
        // REACTIVE REFRESH FALLBACK
        // ----------------------------------------------------

        const refreshed = await performSilentRefresh(api, extraOptions);
        if (!refreshed) {
            return result;
        }

        // ----------------------------------------------------
        // RETRY ORIGINAL REQUEST
        // ----------------------------------------------------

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
