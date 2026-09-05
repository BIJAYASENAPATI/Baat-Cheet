import {
    useModeration,
} from "../../hooks/useModeration";

import {
    useLogout,
} from "../../hooks/useLogout";


function BannedAccount() {

    const {
        reason,
        message,
        restrictionCode,
    } = useModeration();


    const {
        logout,
        isLoggingOut,
    } = useLogout();


    return (

        <main className="restriction-page">

            <section className="restriction-card">

                <div className="restriction-icon">
                    🚫
                </div>


                <h1>
                    Account Banned
                </h1>


                <p className="restriction-message">

                    {
                        message ||
                        "Your account has been banned from using this service."
                    }

                </p>


                {
                    reason && (

                        <div className="restriction-detail">

                            <strong>
                                Reason
                            </strong>

                            <p>
                                {reason}
                            </p>

                        </div>
                    )
                }


                {
                    !reason && (

                        <div className="restriction-detail">

                            <strong>
                                Account Restriction
                            </strong>

                            <p>
                                Your account is currently restricted.
                                Please contact support for more information.
                            </p>

                        </div>
                    )
                }


                {
                    restrictionCode && (

                        <p className="restriction-code">

                            Reference:
                            {" "}
                            {restrictionCode}

                        </p>
                    )
                }


                <p className="restriction-help">

                    If you believe this restriction was applied
                    incorrectly, please contact support.

                </p>


                <button
                    type="button"
                    onClick={
                        logout
                    }
                    disabled={
                        isLoggingOut
                    }
                    className="restriction-logout-button"
                >

                    {
                        isLoggingOut
                            ? "Logging out..."
                            : "Logout"
                    }

                </button>

            </section>

        </main>
    );
}


export default BannedAccount;
