import {
    useNavigate,
} from "react-router-dom";

import {
    useDispatch,
} from "react-redux";

import {
    useLogoutAllMutation,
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


export const useLogoutAll =
    () => {

        const navigate =
            useNavigate();


        const dispatch =
            useDispatch();


        const [
            logoutAllRequest,
            {
                isLoading,
            },
        ] =
            useLogoutAllMutation();


        const logoutAll =
            async () => {

                let serverLogoutAllSucceeded =
                    false;


                try {

                    await logoutAllRequest()
                        .unwrap();


                    serverLogoutAllSucceeded =
                        true;

                } catch (error) {

                    console.error(
                        "Logout all sessions failed:",
                        error
                    );

                } finally {

                    // ========================================
                    // CURRENT BROWSER MUST ALWAYS LOG OUT
                    // ========================================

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
                    serverLogoutAllSucceeded,
                };
            };


        return {

            logoutAll,

            isLoggingOutAll:
                isLoading,
        };
    };
