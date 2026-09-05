import { createSlice, } from "@reduxjs/toolkit";
import { tokenService, } from "../../services/tokenService";


// ============================================================
// RESTORE SAVED AUTH DATA
// ============================================================
const savedAccessToken = tokenService.getAccessToken();
const savedRefreshToken = tokenService.getRefreshToken();
const savedUser = tokenService.getUser();


// ============================================================
// INITIAL STATE
// ============================================================
const initialState = {

    user: savedUser,
    accessToken: savedAccessToken,
    refreshToken: savedRefreshToken,

    isAuthenticated: Boolean(savedUser && (
        savedAccessToken || savedRefreshToken
    )
    ),

    // False until startup session validation finishes.
    isInitialized: false,
};


// ============================================================
// SLICE
// ============================================================
const authSlice = createSlice({

    name: "auth",
    initialState,

    reducers: {

        // ----------------------------------------------------
        // LOGIN / FULL TOKEN UPDATE
        // ----------------------------------------------------
        setCredentials: (
            state,
            action
        ) => {

            const {
                user,
                accessToken,
                refreshToken,
            } = action.payload;


            if (user) {
                state.user = user;
                tokenService.setUser(user);
            }


            if (accessToken) {
                state.accessToken = accessToken;
                tokenService.setAccessToken(accessToken);
            }


            if (refreshToken) {
                state.refreshToken = refreshToken;
                tokenService.setRefreshToken(refreshToken);
            }


            state.isAuthenticated = Boolean(state.user && (
                state.accessToken || state.refreshToken
            )
            );
        },


        // ----------------------------------------------------
        // REFRESH ACCESS TOKEN
        // ----------------------------------------------------
        updateAccessToken: (
            state,
            action
        ) => {

            state.accessToken = action.payload;


            if (action.payload) {
                tokenService.setAccessToken(action.payload);
            }


            state.isAuthenticated =
                Boolean(state.user && (
                    state.accessToken || state.refreshToken
                )
                );
        },


        // ----------------------------------------------------
        // UPDATE CURRENT USER
        // ----------------------------------------------------
        setCurrentUser: (
            state,
            action
        ) => {

            state.user = action.payload;

            if (action.payload) {
                tokenService.setUser(action.payload);
            }


            state.isAuthenticated = Boolean(state.user && (
                state.accessToken || state.refreshToken
            )
            );
        },


        // ----------------------------------------------------
        // STARTUP INITIALIZATION COMPLETE
        // ----------------------------------------------------
        setAuthInitialized: (
            state,
            action
        ) => {

            state.isInitialized = action.payload;
        },


        // ----------------------------------------------------
        // UPDATE ACCOUNT MODERATION STATUS
        // ----------------------------------------------------
        setAccountStatus: (
            state,
            action
        ) => {

            const {
                account_status,
                moderation_reason,
                suspended_until,
            } = action.payload || {};


            if (state.user) {

                state.user = {
                    ...state.user,

                    account_status: account_status !== undefined
                        ? account_status
                        : state.user.account_status,

                    moderation_reason: moderation_reason !== undefined
                        ? moderation_reason
                        : state.user.moderation_reason,

                    suspended_until: suspended_until !== undefined
                        ? suspended_until
                        : state.user.suspended_until,
                };


                tokenService.setUser(state.user);
            }
        },


        // ----------------------------------------------------
        // LOGOUT
        // ----------------------------------------------------
        logoutLocal: (
            state
        ) => {
            state.user = null;
            state.accessToken = null;
            state.refreshToken = null;
            state.isAuthenticated = false;

            // After explicit logout, initialization is no
            // longer pending.
            state.isInitialized = true;

            tokenService.clearAuth();
        },
    },
});


export const {
    setCredentials,
    updateAccessToken,
    setCurrentUser,
    setAccountStatus,
    setAuthInitialized,
    logoutLocal,
} = authSlice.actions;


export default authSlice.reducer;