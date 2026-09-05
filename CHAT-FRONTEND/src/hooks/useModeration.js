import {
    useSelector,
} from "react-redux";

import {
    ACCOUNT_STATUS,
} from "../utils/constants";


export const useModeration = () => {

    const moderation =
        useSelector(
            (state) =>
                state.moderation
        );


    const accountStatus =
        moderation.accountStatus;


    return {

        accountStatus,

        reason:
            moderation.reason,

        suspendedUntil:
            moderation.suspendedUntil,

        message:
            moderation.message,

        restrictionCode:
            moderation.restrictionCode,


        isActive:
            accountStatus ===
            ACCOUNT_STATUS.ACTIVE,


        isSuspended:
            accountStatus ===
            ACCOUNT_STATUS.SUSPENDED,


        isBanned:
            accountStatus ===
            ACCOUNT_STATUS.BANNED,
    };
};
