import {
    ACCOUNT_STATUS,
} from "./constants";


export const normalizeAccountStatus = (
    status
) => {

    if (!status) {
        return ACCOUNT_STATUS.ACTIVE;
    }


    const normalized =
        String(status)
            .trim()
            .toUpperCase();


    if (
        normalized ===
        ACCOUNT_STATUS.SUSPENDED
    ) {
        return ACCOUNT_STATUS.SUSPENDED;
    }


    if (
        normalized ===
        ACCOUNT_STATUS.BANNED
    ) {
        return ACCOUNT_STATUS.BANNED;
    }


    return ACCOUNT_STATUS.ACTIVE;
};


/**
 * Get normalized account status from a status string or user object.
 */
export const getAccountStatus = (
    userOrStatus
) => {

    if (!userOrStatus) {
        return ACCOUNT_STATUS.ACTIVE;
    }


    if (
        typeof userOrStatus === "object"
    ) {

        return normalizeAccountStatus(
            userOrStatus.account_status ||
            userOrStatus.accountStatus ||
            userOrStatus.status
        );
    }


    return normalizeAccountStatus(
        userOrStatus
    );
};


export const getAccountStatusFromUser = (
    user
) => {

    if (!user) {
        return ACCOUNT_STATUS.ACTIVE;
    }


    return normalizeAccountStatus(
        user?.account_status ||
        user?.accountStatus ||
        user?.status
    );
};


export const getModerationDetailsFromUser = (
    user
) => {

    if (!user) {

        return {
            reason: null,
            suspendedUntil: null,
        };
    }


    return {

        reason:
            user?.reason ||
            user?.moderation_reason ||
            user?.suspension_reason ||
            user?.suspensionReason ||
            user?.ban_reason ||
            user?.banReason ||
            null,


        suspendedUntil:
            user?.suspended_until ||
            user?.suspendedUntil ||
            null,
    };
};


// ============================================================
// STATUS CHECKS
// ============================================================

export const isAccountActive = (
    status
) => {

    return (
        normalizeAccountStatus(status) ===
        ACCOUNT_STATUS.ACTIVE
    );
};


export const isAccountSuspended = (
    status
) => {

    return (
        normalizeAccountStatus(status) ===
        ACCOUNT_STATUS.SUSPENDED
    );
};


export const isAccountBanned = (
    status
) => {

    return (
        normalizeAccountStatus(status) ===
        ACCOUNT_STATUS.BANNED
    );
};


// ============================================================
// SUSPENSION EXPIRY
// ============================================================

export const isSuspensionExpired = (
    suspendedUntil
) => {

    if (!suspendedUntil) {
        return false;
    }


    const expiry =
        new Date(
            suspendedUntil
        );


    if (
        Number.isNaN(
            expiry.getTime()
        )
    ) {
        return false;
    }


    return (
        expiry.getTime() <=
        Date.now()
    );
};
