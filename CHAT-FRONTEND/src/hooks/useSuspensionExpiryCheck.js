import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import {
    useDispatch,
    useSelector,
} from "react-redux";

import {
    userApi,
} from "../api/userApi";

import {
    ACCOUNT_STATUS,
} from "../utils/constants";

import {
    setAccountActive,
    setAccountSuspended,
    setAccountBanned,
} from "../store/slices/moderationSlice";

import {
    setCurrentUser,
} from "../store/slices/authSlice";

import {
    getAccountStatusFromUser,
    getModerationDetailsFromUser,
} from "../utils/moderationHelpers";


export const useSuspensionExpiryCheck =
    () => {

        const dispatch =
            useDispatch();


        const {
            accountStatus,
            suspendedUntil,
        } =
            useSelector(
                (state) =>
                    state.moderation
            );


        const [
            isChecking,
            setIsChecking,
        ] =
            useState(false);


        const [
            checkError,
            setCheckError,
        ] =
            useState("");


        const timerRef =
            useRef(null);


        const requestInProgressRef =
            useRef(false);


        const lastAutoCheckedExpiryRef =
            useRef(null);


        const recheckStatus =
            useCallback(
                async () => {

                    if (
                        requestInProgressRef.current
                    ) {
                        return false;
                    }


                    requestInProgressRef.current =
                        true;


                    setIsChecking(
                        true
                    );


                    setCheckError(
                        ""
                    );


                    try {

                        const response =
                            await dispatch(
                                userApi.endpoints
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
                            ).unwrap();


                        const user =
                            response?.user ??
                            response?.data?.user ??
                            response?.data ??
                            response;


                        if (
                            !user ||
                            typeof user !==
                                "object"
                        ) {

                            setCheckError(
                                "Unable to verify your current account status."
                            );

                            return false;
                        }


                        dispatch(
                            setCurrentUser(
                                user
                            )
                        );


                        const status =
                            getAccountStatusFromUser(
                                user
                            );


                        const {
                            reason,
                            suspendedUntil:
                                nextSuspendedUntil,
                        } =
                            getModerationDetailsFromUser(
                                user
                            );


                        // ====================================
                        // BACKEND CONFIRMS ACTIVE
                        // ====================================

                        if (
                            status ===
                            ACCOUNT_STATUS.ACTIVE
                        ) {

                            dispatch(
                                setAccountActive()
                            );


                            return true;
                        }


                        // ====================================
                        // STILL SUSPENDED
                        // ====================================

                        if (
                            status ===
                            ACCOUNT_STATUS.SUSPENDED
                        ) {

                            dispatch(
                                setAccountSuspended({

                                    code:
                                        "ACCOUNT_SUSPENDED",

                                    message:
                                        response?.message ||
                                        "Your account is suspended.",

                                    reason,

                                    suspendedUntil:
                                        nextSuspendedUntil,
                                })
                            );


                            return false;
                        }


                        // ====================================
                        // SUSPENSION CHANGED TO BAN
                        // ====================================

                        if (
                            status ===
                            ACCOUNT_STATUS.BANNED
                        ) {

                            dispatch(
                                setAccountBanned({

                                    code:
                                        "ACCOUNT_BANNED",

                                    message:
                                        response?.message ||
                                        "Your account has been banned.",

                                    reason,
                                })
                            );


                            return false;
                        }


                        return false;

                    } catch (error) {

                        // ====================================================
                        // Moderation 403 is already processed globally
                        // by baseApi Phase 3.2/3.7.
                        // ====================================================

                        if (
                            error?.status ===
                            403
                        ) {

                            return false;
                        }


                        setCheckError(
                            error?.data?.message ||
                            error?.data?.error ||
                            "Unable to verify your account status right now."
                        );


                        return false;

                    } finally {

                        requestInProgressRef.current =
                            false;


                        setIsChecking(
                            false
                        );
                    }
                },
                [
                    dispatch,
                ]
            );


        // ====================================================
        // EXPIRY SCHEDULER TIMER EFFECT
        // ====================================================

        useEffect(
            () => {

                if (
                    timerRef.current
                ) {

                    clearTimeout(
                        timerRef.current
                    );

                    timerRef.current =
                        null;
                }


                if (
                    accountStatus !==
                    ACCOUNT_STATUS.SUSPENDED
                ) {

                    return undefined;
                }


                if (
                    !suspendedUntil
                ) {

                    return undefined;
                }


                const expiryTime =
                    new Date(
                        suspendedUntil
                    ).getTime();


                if (
                    Number.isNaN(
                        expiryTime
                    )
                ) {

                    return undefined;
                }


                let cancelled =
                    false;


                const scheduleCheck =
                    () => {

                        if (cancelled) {
                            return;
                        }


                        const remaining =
                            expiryTime -
                            Date.now();


                        // ============================================
                        // EXPIRY REACHED
                        // ============================================

                        if (
                            remaining <= 0
                        ) {

                            if (
                                lastAutoCheckedExpiryRef.current !==
                                suspendedUntil
                            ) {

                                lastAutoCheckedExpiryRef.current =
                                    suspendedUntil;


                                recheckStatus();
                            }


                            return;
                        }


                        // ============================================
                        // WAKE UP PERIODICALLY (MAX 1 HOUR DELAY)
                        // ============================================

                        const delay =
                            Math.min(
                                remaining,
                                60 * 60 * 1000
                            );


                        timerRef.current =
                            setTimeout(
                                scheduleCheck,
                                delay
                            );
                    };


                scheduleCheck();


                return () => {

                    cancelled =
                        true;


                    if (
                        timerRef.current
                    ) {

                        clearTimeout(
                            timerRef.current
                        );

                        timerRef.current =
                            null;
                    }
                };

            },
            [
                accountStatus,
                suspendedUntil,
                recheckStatus,
            ]
        );


        // ====================================================
        // VISIBILITY CHANGE LISTENER (TAB SWITCH BACK)
        // ====================================================

        useEffect(
            () => {

                const handleVisibilityChange =
                    () => {

                        if (
                            document.visibilityState !==
                            "visible"
                        ) {

                            return;
                        }


                        if (
                            accountStatus !==
                            ACCOUNT_STATUS.SUSPENDED
                        ) {

                            return;
                        }


                        if (!suspendedUntil) {
                            return;
                        }


                        const expiryTime =
                            new Date(
                                suspendedUntil
                            ).getTime();


                        if (
                            Number.isNaN(
                                expiryTime
                            )
                        ) {

                            return;
                        }


                        if (
                            expiryTime <=
                            Date.now()
                        ) {

                            recheckStatus();
                        }
                    };


                document.addEventListener(
                    "visibilitychange",
                    handleVisibilityChange
                );


                return () => {

                    document.removeEventListener(
                        "visibilitychange",
                        handleVisibilityChange
                    );
                };

            },
            [
                accountStatus,
                suspendedUntil,
                recheckStatus,
            ]
        );


        return {

            recheckStatus,

            isChecking,

            checkError,
        };
    };
