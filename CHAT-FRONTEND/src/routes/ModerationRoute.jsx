import {
    Navigate,
    useLocation,
} from "react-router-dom";

import {
    useModeration,
} from "../hooks/useModeration";


function ModerationRoute({
    children,
}) {

    const location =
        useLocation();


    const {
        isSuspended,
        isBanned,
    } = useModeration();


    // ========================================================
    // SUSPENDED ACCOUNT
    // ========================================================

    if (isSuspended) {

        return (
            <Navigate
                to="/account-suspended"
                replace
                state={{
                    from:
                        location.pathname,
                }}
            />
        );
    }


    // ========================================================
    // BANNED ACCOUNT
    // ========================================================

    if (isBanned) {

        return (
            <Navigate
                to="/account-banned"
                replace
                state={{
                    from:
                        location.pathname,
                }}
            />
        );
    }


    // ========================================================
    // ACTIVE ACCOUNT
    // ========================================================

    return children;
}


export default ModerationRoute;
