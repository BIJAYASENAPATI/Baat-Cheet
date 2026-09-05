import { useGetContactsQuery } from "../../api/contactApi";

function UserCard({
    user,

    onViewProfile,
    onAddFriend,

    onAcceptFriend,
    onRejectFriend,
    onCancelFriend,
    onMessage,
    onUnfriend,

    friendshipState = "NONE",
    friendRequest = null,
    friendActionLoading = false,

    showViewProfile = true,
    showAddFriend = true,

    disableViewProfile = false,
    disableAddFriend = false,

    isCurrentUser = false,

    viewProfileLabel = "View Profile",
}) {
    const { data: contactsData } = useGetContactsQuery();
    const savedContactName = user?.phone_number ? contactsData?.contactMap?.[user.phone_number] : "";

    const displayName =
        savedContactName ||
        user?.display_name ||
        user?.phone_number ||
        "Unknown User";


    const avatarUrl =
        user?.avatar_url ||
        "";


    const initial =
        displayName
            .trim()
            .charAt(0)
            .toUpperCase() ||
        "U";


    const handleViewProfile = () => {

        if (
            disableViewProfile ||
            typeof onViewProfile !== "function"
        ) {
            return;
        }


        onViewProfile(user);
    };


    const hasActions =
        showViewProfile ||
        (showAddFriend && !isCurrentUser);


    return (

        <article className="user-card">

            <div className="user-card-avatar">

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


            <div className="user-card-info">

                <h3>

                    {displayName}

                    {
                        isCurrentUser && (

                            <span className="user-card-you-label">
                                You
                            </span>
                        )
                    }

                </h3>


                <p className="user-card-bio">
                    {user?.status_bio || "Hey there! I am using Chat"}
                </p>

            </div>


            {
                hasActions && (

                    <div className="user-card-actions">

                        {
                            showViewProfile && (

                                <button
                                    type="button"
                                    className="user-card-profile-button"
                                    onClick={
                                        handleViewProfile
                                    }
                                    disabled={
                                        disableViewProfile
                                    }
                                >
                                    {viewProfileLabel}
                                </button>
                            )
                        }


                        {
                            showAddFriend &&
                            !isCurrentUser && (

                                <>
                                    {
                                        friendshipState === "NONE" && (

                                            <button
                                                type="button"
                                                className="user-card-friend-button"
                                                onClick={() =>
                                                    onAddFriend?.(user)
                                                }
                                                disabled={
                                                    disableAddFriend ||
                                                    friendActionLoading
                                                }
                                            >
                                                {
                                                    friendActionLoading
                                                        ? "Sending..."
                                                        : "Add Friend"
                                                }
                                            </button>
                                        )
                                    }


                                    {
                                        friendshipState === "OUTGOING_PENDING" && (

                                            <button
                                                type="button"
                                                className="user-card-secondary-button"
                                                onClick={() =>
                                                    onCancelFriend?.(friendRequest)
                                                }
                                                disabled={
                                                    friendActionLoading
                                                }
                                            >
                                                {
                                                    friendActionLoading
                                                        ? "Cancelling..."
                                                        : "Cancel Request"
                                                }
                                            </button>
                                        )
                                    }


                                    {
                                        friendshipState === "INCOMING_PENDING" && (

                                            <div className="user-card-friend-response">

                                                <button
                                                    type="button"
                                                    className="user-card-friend-button"
                                                    onClick={() =>
                                                        onAcceptFriend?.(friendRequest)
                                                    }
                                                    disabled={
                                                        friendActionLoading
                                                    }
                                                >
                                                    {
                                                        friendActionLoading
                                                            ? "Working..."
                                                            : "Accept"
                                                    }
                                                </button>

                                                <button
                                                    type="button"
                                                    className="user-card-secondary-button"
                                                    onClick={() =>
                                                        onRejectFriend?.(friendRequest)
                                                    }
                                                    disabled={
                                                        friendActionLoading
                                                    }
                                                >
                                                    Reject
                                                </button>

                                            </div>
                                        )
                                    }


                                    {
                                        friendshipState === "FRIENDS" && (

                                            <div className="user-card-friend-response">

                                                {typeof onMessage === "function" && (
                                                    <button
                                                        type="button"
                                                        className="user-card-friend-button"
                                                        onClick={() => onMessage?.(user)}
                                                    >
                                                        Message
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    className="user-card-secondary-button"
                                                    onClick={() =>
                                                        onUnfriend?.(friendRequest)
                                                    }
                                                    disabled={
                                                        friendActionLoading
                                                    }
                                                >
                                                    {
                                                        friendActionLoading
                                                            ? "Removing..."
                                                            : "Unfriend"
                                                    }
                                                </button>

                                            </div>
                                        )
                                    }
                                </>
                            )
                        }

                    </div>
                )
            }

        </article>
    );
}


export default UserCard;
