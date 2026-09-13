import {
    Navigate,
    useLocation,
} from "react-router-dom";

import {
    useAuth,
} from "../hooks/useAuth";

import {
    USER_ROLES,
} from "../utils/constants";


function ProtectedRoute({
    children,
}) {

    const {
        isAuthenticated,
        isInitialized,
        role,
    } = useAuth();

    const location =
        useLocation();


    if (!isInitialized) {
        return null;
    }


    if (!isAuthenticated) {

        return (
            <Navigate
                to="/login"
                replace
                state={{
                    from:
                        location.pathname + location.search,
                }}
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


    return children;
}


export default ProtectedRoute;
