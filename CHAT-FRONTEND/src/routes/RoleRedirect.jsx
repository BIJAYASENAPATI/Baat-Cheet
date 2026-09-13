import {
    Navigate,
} from "react-router-dom";

import {
    useAuth,
} from "../hooks/useAuth";

import {
    useModeration,
} from "../hooks/useModeration";

import {
    USER_ROLES,
} from "../utils/constants";


function RoleRedirect() {

    const {
        isAuthenticated,
        isInitialized,
        role,
    } = useAuth();


    const {
        isSuspended,
        isBanned,
    } = useModeration();


    if (!isInitialized) {
        return null;
    }


    if (
        !isAuthenticated
    ) {

        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }


    if (
        isSuspended
    ) {

        return (
            <Navigate
                to="/account-suspended"
                replace
            />
        );
    }


    if (
        isBanned
    ) {

        return (
            <Navigate
                to="/account-banned"
                replace
            />
        );
    }


    if (
        role ===
        USER_ROLES.SYSTEM_ADMIN
    ) {

        return (
            <Navigate
                to="/admin/dashboard"
                replace
            />
        );
    }


    return (
        <Navigate
            to="/chats"
            replace
        />
    );
}


export default RoleRedirect;
