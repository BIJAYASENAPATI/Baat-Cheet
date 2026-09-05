import {
    ACCOUNT_STATUS,
} from "./constants";


export const getModerationRestrictionFromError = (
    error
) => {

    if (
        error?.status !== 403
    ) {
        return null;
    }


    const data =
        error?.data;


    if (
        !data ||
        typeof data !== "object"
    ) {
        return null;
    }


    const code =
        String(
            data?.code || ""
        ).toUpperCase();


    // ========================================================
    // SUSPENDED
    // ========================================================

    if (
        code ===
        "ACCOUNT_SUSPENDED"
    ) {

        return {

            type:
                ACCOUNT_STATUS.SUSPENDED,

            code,

            message:
                data?.message ||
                "Your account is suspended.",

            reason:
                data?.reason ||
                data?.suspension_reason ||
                null,

            suspendedUntil:
                data?.suspendedUntil ||
                data?.suspended_until ||
                null,
        };
    }


    // ========================================================
    // BANNED
    // ========================================================

    if (
        code ===
        "ACCOUNT_BANNED"
    ) {

        return {

            type:
                ACCOUNT_STATUS.BANNED,

            code,

            message:
                data?.message ||
                "Your account has been banned.",

            reason:
                data?.reason ||
                data?.ban_reason ||
                null,

            suspendedUntil:
                null,
        };
    }


    // ========================================================
    // ORDINARY 403
    // ========================================================

    return null;
};


export const applyModerationRestriction = (
    restriction,
    dispatch,
    actions
) => {

    if (!restriction) {
        return false;
    }


    const {
        setAccountSuspended,
        setAccountBanned,
    } = actions;


    if (
        restriction.type ===
        ACCOUNT_STATUS.SUSPENDED
    ) {

        dispatch(
            setAccountSuspended({

                code:
                    restriction.code,

                message:
                    restriction.message,

                reason:
                    restriction.reason,

                suspendedUntil:
                    restriction.suspendedUntil,
            })
        );


        return true;
    }


    if (
        restriction.type ===
        ACCOUNT_STATUS.BANNED
    ) {

        dispatch(
            setAccountBanned({

                code:
                    restriction.code,

                message:
                    restriction.message,

                reason:
                    restriction.reason,
            })
        );


        return true;
    }


    return false;
};
