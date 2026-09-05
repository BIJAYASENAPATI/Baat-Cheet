import {
    Navigate,
    useLocation,
} from "react-router-dom";

import {
    useAuth,
} from "../hooks/useAuth";


function AuthenticatedRoute({
    children,
}) {

    const {
        isAuthenticated,
        isInitialized,
    } =
        useAuth();


    const location =
        useLocation();


    if (
        !isInitialized
    ) {

        return null;
    }


    if (
        !isAuthenticated
    ) {

        return (

            <Navigate
                to="/login"
                replace
                state={{
                    from:
                        location,
                }}
            />
        );
    }


    return children;
}


export default AuthenticatedRoute;
