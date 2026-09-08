import {
    useEffect,
    useRef,
} from "react";

import {
    useDispatch,
    useSelector,
} from "react-redux";

import {
    userApi,
} from "../api/userApi";

import { store } from "../store/store";

import {
    logoutLocal,
    setAuthInitialized,
    setCurrentUser,
} from "../store/slices/authSlice";

import {
    setAccountActive,
    setAccountBanned,
    setAccountSuspended,
} from "../store/slices/moderationSlice";

import {
    ACCOUNT_STATUS,
} from "../utils/constants";

import {
    normalizeAccountStatus,
} from "../utils/moderationHelpers";

import {
    connectSocket,
    disconnectSocket,
} from "../socket/socketClient";

import {
    registerGroupListeners,
} from "../socket/registerGroupListeners";

import {
    registerNotificationListeners,
} from "../socket/registerNotificationListeners";

import {
    registerCallListeners,
} from "../socket/registerCallListeners";

import {
    registerGroupCallListeners,
} from "../socket/registerGroupCallListeners";

import {
    registerPresenceListeners,
} from "../socket/registerPresenceListeners";

import { useInactivityLogout } from "../hooks/useInactivityLogout";


function AuthBootstrap({
    children,
}) {

    const dispatch =
        useDispatch();

    useInactivityLogout();


    const startedRef =
        useRef(false);


    const {
        user,
        accessToken,
        refreshToken,
        isInitialized,
    } = useSelector(
        (state) =>
            state.auth
    );


    // Central socket lifecycle management
    useEffect(() => {
        if (accessToken) {
            const socket = connectSocket(accessToken);
            const cleanupGroupListeners = registerGroupListeners(socket, dispatch);
            const cleanupNotificationListeners = registerNotificationListeners(socket, dispatch);
            const cleanupCallListeners = registerCallListeners(
                socket,
                dispatch,
                () => store.getState()
            );
            const cleanupGroupCallListeners = registerGroupCallListeners(
                socket,
                dispatch,
                () => store.getState()
            );
            const cleanupPresenceListeners = registerPresenceListeners(socket, dispatch);

            const handleSessionRevoked = () => {
                dispatch(logoutLocal());
            };

            if (socket) {
                socket.on("sessionRevoked", handleSessionRevoked);
            }

            return () => {
                if (socket) {
                    socket.off("sessionRevoked", handleSessionRevoked);
                }
                if (typeof cleanupGroupListeners === "function") {
                    cleanupGroupListeners();
                }
                if (typeof cleanupNotificationListeners === "function") {
                    cleanupNotificationListeners();
                }
                if (typeof cleanupCallListeners === "function") {
                    cleanupCallListeners();
                }
                if (typeof cleanupGroupCallListeners === "function") {
                    cleanupGroupCallListeners();
                }
                if (typeof cleanupPresenceListeners === "function") {
                    cleanupPresenceListeners();
                }
            };
        } else {
            disconnectSocket();
        }
    }, [accessToken, dispatch]);


    useEffect(
        () => {

            // React StrictMode executes effects more than once
            // during development. Prevent duplicate bootstrap
            // requests.

            if (startedRef.current) {
                return;
            }


            startedRef.current =
                true;


            const initializeAuth =
                async () => {

                    // --------------------------------------------
                    // COMPLETELY LOGGED OUT
                    // --------------------------------------------

                    if (
                        !accessToken &&
                        !refreshToken &&
                        !user
                    ) {

                        dispatch(
                            setAuthInitialized(
                                true
                            )
                        );

                        return;
                    }


                    // --------------------------------------------
                    // USER DATA EXISTS BUT NO TOKENS
                    // --------------------------------------------
                    //
                    // This is corrupted/stale persisted state.
                    //

                    if (
                        user &&
                        !accessToken &&
                        !refreshToken
                    ) {

                        dispatch(
                            logoutLocal()
                        );

                        return;
                    }


                    // --------------------------------------------
                    // VALIDATE SESSION WITH BACKEND
                    // --------------------------------------------

                    try {

                        const request =
                            dispatch(
                                userApi
                                    .endpoints
                                    .getMyProfile
                                    .initiate(
                                        undefined,
                                        {
                                            forceRefetch:
                                                true,

                                            subscribe:
                                                false,
                                        }
                                    )
                            );


                        const profileResponse =
                            await request.unwrap();


                        // ----------------------------------------
                        // NORMALIZE PROFILE RESPONSE
                        // ----------------------------------------
                        //
                        // Supports:
                        //
                        // { user: {...} }
                        // { data: {...} }
                        // or direct {...}
                        //

                        const profileUser =
                            profileResponse?.user ||
                            profileResponse?.data ||
                            profileResponse;


                        if (
                            profileUser &&
                            typeof profileUser ===
                                "object"
                        ) {

                            dispatch(
                                setCurrentUser(
                                    profileUser
                                )
                            );


                            const status =
                                normalizeAccountStatus(
                                    profileUser?.account_status ||
                                    profileUser?.accountStatus ||
                                    profileUser?.status
                                );


                            if (
                                status ===
                                ACCOUNT_STATUS.SUSPENDED
                            ) {

                                dispatch(
                                    setAccountSuspended({

                                        reason:
                                            profileUser?.moderation_reason ||
                                            profileUser?.suspension_reason ||
                                            profileUser?.suspensionReason ||
                                            null,

                                        suspendedUntil:
                                            profileUser?.suspended_until ||
                                            profileUser?.suspendedUntil ||
                                            null,
                                    })
                                );

                            } else if (
                                status ===
                                ACCOUNT_STATUS.BANNED
                            ) {

                                dispatch(
                                    setAccountBanned({

                                        reason:
                                            profileUser?.moderation_reason ||
                                            profileUser?.ban_reason ||
                                            profileUser?.banReason ||
                                            null,
                                    })
                                );

                            } else {

                                dispatch(
                                    setAccountActive()
                                );
                            }
                        }



                    } catch (error) {

                        const status =
                            error?.status;


                        // ----------------------------------------
                        // INVALID AUTHENTICATION
                        // ----------------------------------------
                        //
                        // Phase 2.8 may already have called
                        // logoutLocal() after refresh failure.
                        // This is an additional safeguard.
                        //

                        if (
                            status === 401
                        ) {

                            dispatch(
                                logoutLocal()
                            );
                        }


                        // IMPORTANT:
                        //
                        // Do NOT automatically destroy the session
                        // for every 403/network/server error.
                        //
                        // 403 may later represent:
                        // suspended/banned/moderation state.
                        //
                        // FETCH_ERROR may simply mean backend
                        // temporarily unavailable.
                    } finally {

                        dispatch(
                            setAuthInitialized(
                                true
                            )
                        );
                    }
                };


            initializeAuth();

        },
        [
            accessToken,
            refreshToken,
            user,
            dispatch,
        ]
    );


    // ============================================================
    // BLOCK ROUTER UNTIL AUTH CHECK FINISHES
    // ============================================================

    if (!isInitialized) {

        return (
            <div className="auth-loading-page">

                <div className="auth-loading-card">

                    <h2>
                        Baat-Cheet
                    </h2>

                    <p>
                        Checking session...
                    </p>

                </div>

            </div>
        );
    }


    return children;
}


export default AuthBootstrap;
