import {
    Navigate,
} from "react-router-dom";

import {
    useAuth,
} from "../hooks/useAuth";

import {
    USER_ROLES,
} from "../utils/constants";


function AdminRoute({
    children,
}) {

    const {
        isAuthenticated,
        role,
    } = useAuth();


    if (!isAuthenticated) {

        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }


    if (
        role !==
        USER_ROLES.SYSTEM_ADMIN
    ) {

        return (
            <Navigate
                to="/chat"
                replace
            />
        );
    }


    return children;
}


export default AdminRoute;
