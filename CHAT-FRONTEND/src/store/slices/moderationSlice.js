import {
    createSlice,
} from "@reduxjs/toolkit";

import {
    ACCOUNT_STATUS,
} from "../../utils/constants";


const initialState = {

    accountStatus:
        ACCOUNT_STATUS.ACTIVE,

    reason:
        null,

    suspendedUntil:
        null,

    message:
        null,

    restrictionCode:
        null,
};


const moderationSlice =
    createSlice({

        name:
            "moderation",

        initialState,

        reducers: {

            // ================================================
            // ACTIVE
            // ================================================

            setAccountActive: (
                state
            ) => {

                state.accountStatus =
                    ACCOUNT_STATUS.ACTIVE;

                state.reason =
                    null;

                state.suspendedUntil =
                    null;

                state.message =
                    null;

                state.restrictionCode =
                    null;
            },


            // ================================================
            // SUSPENDED
            // ================================================

            setAccountSuspended: (
                state,
                action
            ) => {

                // A stale suspension response must not
                // downgrade an already-known ban.
                if (
                    state.accountStatus ===
                    ACCOUNT_STATUS.BANNED
                ) {
                    return;
                }


                const payload =
                    action.payload || {};


                state.accountStatus =
                    ACCOUNT_STATUS.SUSPENDED;


                state.reason =
                    payload.reason ||
                    null;


                state.suspendedUntil =
                    payload.suspendedUntil ||
                    payload.suspended_until ||
                    null;


                state.message =
                    payload.message ||
                    null;


                state.restrictionCode =
                    payload.code ||
                    null;
            },


            // ================================================
            // BANNED
            // ================================================

            setAccountBanned: (
                state,
                action
            ) => {

                const payload =
                    action.payload || {};


                state.accountStatus =
                    ACCOUNT_STATUS.BANNED;


                state.reason =
                    payload.reason ||
                    null;


                state.suspendedUntil =
                    null;


                state.message =
                    payload.message ||
                    null;


                state.restrictionCode =
                    payload.code ||
                    null;
            },


            // ================================================
            // GENERIC STATUS
            // ================================================

            setModerationState: (
                state,
                action
            ) => {

                const payload =
                    action.payload || {};


                state.accountStatus =
                    payload.accountStatus ||
                    payload.account_status ||
                    ACCOUNT_STATUS.ACTIVE;


                state.reason =
                    payload.reason ||
                    null;


                state.suspendedUntil =
                    payload.suspendedUntil ||
                    payload.suspended_until ||
                    null;


                state.message =
                    payload.message ||
                    null;


                state.restrictionCode =
                    payload.code ||
                    null;
            },


            // ================================================
            // RESET
            // ================================================

            resetModeration: () => {

                return {
                    ...initialState,
                };
            },
        },
    });


export const {

    setAccountActive,

    setAccountSuspended,

    setAccountBanned,

    setModerationState,

    resetModeration,

} = moderationSlice.actions;


export default moderationSlice.reducer;
