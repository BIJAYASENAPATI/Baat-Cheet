function FriendRequestCard({

    request,
    type,

    onViewProfile,

    onAccept,
    onReject,
    onCancel,

    activeAction = null,

}) {

    const isIncoming =
        type === "incoming";


    const user =
        isIncoming
            ? request?.senderUser
            : request?.receiverUser;


    const displayName =
        user?.display_name ||
        "Unknown User";


    const phoneNumber =
        user?.phone_number ||
        (
            isIncoming
                ? request?.sender
                : request?.receiver
        );


    const avatarUrl =
        user?.avatar_url || "";


    const initial =
        displayName
            .trim()
            .charAt(0)
            .toUpperCase() ||
        "U";


    const isWorking =
        activeAction
            ?.requestId ===
        request?.id;


    const actionType =
        isWorking
            ? activeAction?.type
            : null;


    return (

        <article className="friend-request-card">

            <div className="friend-request-avatar">

                {
                    avatarUrl
                        ? (

                            <img
                                src={avatarUrl}
                                alt={`${displayName} avatar`}
                                crossOrigin="anonymous"
                                referrerPolicy="no-referrer"
                            />
                        )
                        : (

                            <span>
                                {initial}
                            </span>
                        )
                }

            </div>


            <div className="friend-request-info">

                <h3>
                    {displayName}
                </h3>

                <p className="friend-request-bio">
                    {user?.status_bio || "Hey there! I am using Chat"}
                </p>

            </div>


            <div className="friend-request-actions">

                <button
                    type="button"
                    className="friend-request-secondary-button view-profile-btn"
                    onClick={() =>
                        onViewProfile?.(
                            user,
                            phoneNumber
                        )
                    }
                    disabled={
                        !phoneNumber ||
                        isWorking
                    }
                >
                    View Profile
                </button>


                {
                    isIncoming
                        ? (

                            <>
                                <button
                                    type="button"
                                    className="friend-request-primary-button accept-btn"
                                    onClick={() =>
                                        onAccept?.(
                                            request
                                        )
                                    }
                                    disabled={
                                        isWorking
                                    }
                                >
                                    {
                                        actionType ===
                                        "accept"
                                            ? "Accepting..."
                                            : "✓ Accept"
                                    }
                                </button>


                                <button
                                    type="button"
                                    className="friend-request-danger-button reject-btn"
                                    onClick={() =>
                                        onReject?.(
                                            request
                                        )
                                    }
                                    disabled={
                                        isWorking
                                    }
                                >
                                    {
                                        actionType ===
                                        "reject"
                                            ? "Rejecting..."
                                            : "✕ Reject"
                                    }
                                </button>
                            </>
                        )
                        : (

                            <button
                                type="button"
                                className="friend-request-danger-button cancel-btn"
                                onClick={() =>
                                    onCancel?.(
                                        request
                                    )
                                }
                                disabled={
                                    isWorking
                                }
                            >
                                {
                                    actionType ===
                                    "cancel"
                                        ? "Cancelling..."
                                        : "Cancel Request"
                                }
                            </button>
                        )
                }

            </div>

        </article>
    );
}


export default FriendRequestCard;
