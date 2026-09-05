import {
    Navigate,
} from "react-router-dom";

import {
    useModeration,
} from "../hooks/useModeration";

import {
    useAuth,
} from "../hooks/useAuth";

import {
    USER_ROLES,
} from "../utils/constants";


function RestrictionRoute({
    type,
    children,
}) {

    const {
        isSuspended,
        isBanned,
    } = useModeration();


    const {
        role,
    } = useAuth();


    // ========================================================
    // SUSPENSION PAGE
    // ========================================================

    if (
        type === "SUSPENDED"
    ) {

        if (isBanned) {

            return (
                <Navigate
                    to="/account-banned"
                    replace
                />
            );
        }


        if (!isSuspended) {

            return (
                <Navigate
                    to={
                        role ===
                        USER_ROLES.SYSTEM_ADMIN
                            ? "/admin/dashboard"
                            : "/chat"
                    }
                    replace
                />
            );
        }


        return children;
    }


    // ========================================================
    // BAN PAGE
    // ========================================================

    if (
        type === "BANNED"
    ) {

        if (isSuspended) {

            return (
                <Navigate
                    to="/account-suspended"
                    replace
                />
            );
        }


        if (!isBanned) {

            return (
                <Navigate
                    to={
                        role ===
                        USER_ROLES.SYSTEM_ADMIN
                            ? "/admin/dashboard"
                            : "/chat"
                    }
                    replace
                />
            );
        }


        return children;
    }


    // Invalid type should never expose restricted page.
    return (
        <Navigate
            to={
                role ===
                USER_ROLES.SYSTEM_ADMIN
                    ? "/admin/dashboard"
                    : "/chat"
            }
            replace
        />
    );
}


export default RestrictionRoute;
