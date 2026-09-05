import {
    useAuth,
} from "../../hooks/useAuth";

import {
    useLogout,
} from "../../hooks/useLogout";

import {
    useLogoutAll,
} from "../../hooks/useLogoutAll";

import {
    useGetMyProfileQuery,
} from "../../api/userApi";




function Chat() {

    const {
        user,
        role,
        isAuthenticated,
    } = useAuth();


    const {
        logout,
        isLoggingOut,
    } = useLogout();

    const {
        logoutAll,
        isLoggingOutAll,
    } = useLogoutAll();




    const {
        data: profileData,
        isLoading: isProfileLoading,
        isError: isProfileError,
        error: profileError,
    } = useGetMyProfileQuery();


    return (
        <main style={{ padding: "20px", fontFamily: "sans-serif" }}>

            <h1>
                Baat-Cheet
            </h1>


            <h2>
                User Chat
            </h2>


            <p>
                Authenticated:{" "}
                {
                    isAuthenticated
                        ? "Yes"
                        : "No"
                }
            </p>


            <p>
                Name:{" "}
                {
                    user?.display_name ||
                    "-"
                }
            </p>


            <p>
                Role:{" "}
                {
                    role ||
                    "-"
                }
            </p>




            <div style={{ display: "flex", gap: "10px", marginTop: "12px" }}>
                <button
                    type="button"
                    onClick={logout}
                    disabled={
                        isLoggingOut || isLoggingOutAll
                    }
                    style={{ padding: "8px 16px", cursor: "pointer" }}
                >
                    {
                        isLoggingOut
                            ? "Logging out..."
                            : "Logout"
                    }
                </button>

                <button
                    type="button"
                    onClick={logoutAll}
                    disabled={
                        isLoggingOut || isLoggingOutAll
                    }
                    style={{ padding: "8px 16px", cursor: "pointer" }}
                >
                    {
                        isLoggingOutAll
                            ? "Logging out all sessions..."
                            : "Logout All Sessions"
                    }
                </button>
            </div>


            <hr style={{ margin: "20px 0" }} />


            <section style={{ padding: "12px", background: "#f5f5f5", borderRadius: "6px" }}>

                <h3>
                    Protected API Test
                </h3>


                {
                    isProfileLoading &&
                    (
                        <p>
                            Loading profile...
                        </p>
                    )
                }


                {
                    isProfileError &&
                    (
                        <pre style={{ color: "red" }}>
                            {
                                JSON.stringify(
                                    profileError,
                                    null,
                                    2
                                )
                            }
                        </pre>
                    )
                }


                {
                    profileData &&
                    (
                        <pre style={{ fontSize: "12px" }}>
                            {
                                JSON.stringify(
                                    profileData,
                                    null,
                                    2
                                )
                            }
                        </pre>
                    )
                }

            </section>

        </main>
    );
}


export default Chat;
