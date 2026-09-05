import {
    useModeration,
} from "../../hooks/useModeration";

import {
    useLogout,
} from "../../hooks/useLogout";

import {
    useSuspensionExpiryCheck,
} from "../../hooks/useSuspensionExpiryCheck";

import {
    isSuspensionExpired,
} from "../../utils/moderationHelpers";


function SuspendedAccount() {

    const {
        reason,
        suspendedUntil,
        message,
        restrictionCode,
    } = useModeration();


    const {
        logout,
        isLoggingOut,
    } = useLogout();


    const {
        recheckStatus,
        isChecking,
        checkError,
    } =
        useSuspensionExpiryCheck();


    const expired =
        isSuspensionExpired(
            suspendedUntil
        );


    const getFormattedSuspensionDate =
        () => {

            if (!suspendedUntil) {
                return null;
            }


            const date =
                new Date(
                    suspendedUntil
                );


            if (
                Number.isNaN(
                    date.getTime()
                )
            ) {
                return null;
            }


            return date.toLocaleString();
        };


    const formattedSuspensionDate =
        getFormattedSuspensionDate();


    const handleCheckStatus =
        async () => {

            await recheckStatus();
        };


    return (

        <main className="restriction-page">

            <section className="restriction-card">

                <div className="restriction-icon">
                    ⚠️
                </div>


                <h1>
                    Account Suspended
                </h1>


                <p className="restriction-message">

                    {
                        message ||
                        "Your account has been temporarily suspended."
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
                    formattedSuspensionDate && (

                        <div className="restriction-detail">

                            <strong>
                                Suspended Until
                            </strong>

                            <p>
                                {formattedSuspensionDate}
                            </p>

                        </div>
                    )
                }


                {
                    !formattedSuspensionDate && (

                        <div className="restriction-detail">

                            <strong>
                                Suspension Duration
                            </strong>

                            <p>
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

                    If you believe this restriction was applied incorrectly,
                    please contact support.

                </p>


                {
                    checkError && (

                        <p
                            className="restriction-error"
                            role="alert"
                        >

                            {checkError}

                        </p>
                    )
                }


                {
                    expired ? (

                        <div className="restriction-expired">

                            <p>
                                The scheduled suspension period has ended.
                                We need to confirm your current account status
                                with the server.
                            </p>


                            <button
                                type="button"
                                onClick={
                                    handleCheckStatus
                                }
                                disabled={
                                    isChecking
                                }
                            >

                                {
                                    isChecking
                                        ? "Checking..."
                                        : "Check Account Status"
                                }

                            </button>

                        </div>

                    ) : (

                        <button
                            type="button"
                            onClick={
                                handleCheckStatus
                            }
                            disabled={
                                isChecking
                            }
                            className="restriction-check-button"
                        >

                            {
                                isChecking
                                    ? "Checking..."
                                    : "Check Account Status"
                            }

                        </button>
                    )
                }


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


export default SuspendedAccount;
