import {
    useSelector,
} from "react-redux";

import {
    ACCOUNT_STATUS,
} from "../utils/constants";

import {
    getAccountStatus,
} from "../utils/moderationHelpers";


export const useAuth = () => {

    const auth =
        useSelector(
            (state) =>
                state.auth
        );


    const moderation =
        useSelector(
            (state) =>
                state.moderation
        );


    const user =
        auth.user;


    // Moderation state from store takes precedence if set, otherwise from user object
    const accountStatus =
        moderation?.accountStatus !== ACCOUNT_STATUS.ACTIVE
            ? moderation.accountStatus
            : getAccountStatus(user);


    const isActive =
        accountStatus ===
        ACCOUNT_STATUS.ACTIVE;


    const isSuspended =
        accountStatus ===
        ACCOUNT_STATUS.SUSPENDED;


    const isBanned =
        accountStatus ===
        ACCOUNT_STATUS.BANNED;


    const moderationReason =
        moderation?.reason ||
        user?.moderation_reason ||
        null;


    const suspendedUntil =
        moderation?.suspendedUntil ||
        user?.suspended_until ||
        null;


    return {

        user,

        accessToken:
            auth.accessToken,

        refreshToken:
            auth.refreshToken,

        isAuthenticated:
            auth.isAuthenticated,

        isInitialized:
            auth.isInitialized,

        role:
            user?.system_role ||
            null,

        // ----------------------------------------------------
        // ACCOUNT MODERATION STATE & HELPERS
        // ----------------------------------------------------

        accountStatus,

        isActive,

        isSuspended,

        isBanned,

        moderationReason,

        suspendedUntil,

        restrictionMessage:
            moderation?.message ||
            null,

        restrictionCode:
            moderation?.restrictionCode ||
            null,
    };
};

export default useAuth;
