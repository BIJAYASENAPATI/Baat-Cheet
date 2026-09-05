import {
    useNavigate,
} from "react-router-dom";

import {
    useDispatch,
    useSelector,
} from "react-redux";

import {
    useLogoutMutation,
} from "../api/authApi";

import {
    baseApi,
} from "../api/baseApi";

import {
    logoutLocal,
} from "../store/slices/authSlice";

import {
    resetModeration,
} from "../store/slices/moderationSlice";

import {
    disconnectSocket,
} from "../socket/socketClient";


export const useLogout =
    () => {

        const navigate =
            useNavigate();


        const dispatch =
            useDispatch();


        const refreshToken =
            useSelector(
                (state) =>
                    state.auth.refreshToken
            );


        const [
            logoutRequest,
            {
                isLoading,
            },
        ] =
            useLogoutMutation();


        const logout =
            async () => {

                let serverLogoutSucceeded =
                    false;


                try {

                    if (
                        refreshToken
                    ) {

                        await logoutRequest({

                            refreshToken,

                        }).unwrap();


                        serverLogoutSucceeded =
                            true;
                    }

                } catch (error) {

                    console.error(
                        "Server logout failed:",
                        error
                    );

                } finally {

                    // ========================================
                    // ALWAYS CLEAR CURRENT BROWSER SESSION
                    // ========================================

                    disconnectSocket();


                    dispatch(
                        logoutLocal()
                    );


                    dispatch(
                        resetModeration()
                    );


                    dispatch(
                        baseApi.util
                            .resetApiState()
                    );


                    navigate(
                        "/login",
                        {
                            replace: true,
                        }
                    );
                }


                return {
                    serverLogoutSucceeded,
                };
            };


        return {

            logout,

            isLoggingOut:
                isLoading,
        };
    };
