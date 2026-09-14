import {
    useMemo,
    useState,
} from "react";
import "./CreateGroupModal.css";

import {
    useNavigate,
} from "react-router-dom";

import {
    useCreateGroupChatMutation,
} from "../../api/chatApi";

import {
    useGetFriendRequestsQuery,
} from "../../api/friendRequestApi";

import {
    getFriendFromRequest,
} from "../../utils/friendship";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

import { useAuth } from "../../hooks/useAuth";


function CreateGroupModal({
    open,
    onClose,
}) {
    const navigate =
        useNavigate();

    const {
        user: currentUser,
    } =
        useAuth();


    const [
        groupName,
        setGroupName,
    ] =
        useState("");


    const [
        searchTerm,
        setSearchTerm,
    ] =
        useState("");


    const [
        selectedPhones,
        setSelectedPhones,
    ] =
        useState([]);


    const [
        formError,
        setFormError,
    ] =
        useState("");


    const {
        currentData:
            acceptedRequests = [],

        isLoading:
            isLoadingFriends,

        isError:
            isFriendsError,
    } =
        useGetFriendRequestsQuery(
            {
                type: "all",
                status: "accepted",
            },
            {
                skip: !open,
            }
        );


    const [
        createGroupChat,
        {
            isLoading:
                isCreating,
        },
    ] =
        useCreateGroupChatMutation();


    const friends =
        useMemo(() => {
            const unique =
                new Map();


            acceptedRequests.forEach(
                (request) => {
                    const friend =
                        getFriendFromRequest(
                            request,
                            currentUser
                                ?.phone_number
                        );


                    if (
                        !friend
                            ?.phone_number
                    ) {
                        return;
                    }


                    unique.set(
                        friend.phone_number,
                        friend
                    );
                }
            );


            return Array.from(
                unique.values()
            );
        }, [
            acceptedRequests,
            currentUser?.phone_number,
        ]);


    const filteredFriends =
        useMemo(() => {
            const query =
                searchTerm
                    .trim()
                    .toLowerCase();


            if (!query) {
                return friends;
            }


            return friends.filter(
                (friend) => {
                    const name =
                        friend
                            ?.display_name
                            ?.toLowerCase() ||
                        "";

                    const phone =
                        friend
                            ?.phone_number
                            ?.toLowerCase() ||
                        "";

                    return (
                        name.includes(
                            query
                        ) ||
                        phone.includes(
                            query
                        )
                    );
                }
            );
        }, [
            friends,
            searchTerm,
        ]);


    const toggleFriend =
        (phoneNumber) => {
            setSelectedPhones(
                (current) =>
                    current.includes(
                        phoneNumber
                    )
                        ? current.filter(
                              (phone) =>
                                  phone !==
                                  phoneNumber
                          )
                        : [
                              ...current,
                              phoneNumber,
                          ]
            );
        };


    const resetForm = () => {
        setGroupName("");
        setSearchTerm("");
        setSelectedPhones([]);
        setFormError("");
    };


    const handleClose = () => {
        if (isCreating) {
            return;
        }

        resetForm();
        onClose?.();
    };


    const handleSubmit =
        async (event) => {
            event.preventDefault();

            setFormError("");


            const normalizedName =
                groupName.trim();


            if (!normalizedName) {
                setFormError(
                    "Enter a group name."
                );

                return;
            }


            if (
                selectedPhones.length ===
                0
            ) {
                setFormError(
                    "Select at least one friend."
                );

                return;
            }


            try {
                const response =
                    await createGroupChat({
                        groupName:
                            normalizedName,

                        participantIds:
                            selectedPhones,
                    }).unwrap();


                const createdChat =
                    response?.chat;


                if (!createdChat?.id) {
                    setFormError(
                        "Group was created, but the chat could not be opened."
                    );

                    return;
                }


                resetForm();
                onClose?.();


                navigate(
                    `/chat?id=${createdChat.id}`
                );

            } catch (error) {
                setFormError(
                    getApiErrorMessage(
                        error,
                        "Unable to create the group."
                    )
                );
            }
        };


    if (!open) {
        return null;
    }


    return (
        <div
            className="group-modal-backdrop"
            onMouseDown={
                handleClose
            }
        >
            <div
                className="group-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-group-title"
                onMouseDown={(
                    event
                ) =>
                    event.stopPropagation()
                }
            >
                <div className="group-modal-header">

                    <h2 id="create-group-title">
                        Create group
                    </h2>

                    <button
                        type="button"
                        onClick={
                            handleClose
                        }
                        disabled={
                            isCreating
                        }
                        aria-label="Close"
                    >
                        ×
                    </button>

                </div>


                <form
                    onSubmit={
                        handleSubmit
                    }
                >
                    <label className="group-field">
                        <span>
                            Group name
                        </span>

                        <input
                            id="create-group-name-input"
                            name="groupName"
                            type="text"
                            value={
                                groupName
                            }
                            onChange={(
                                event
                            ) =>
                                setGroupName(
                                    event
                                        .target
                                        .value
                                )
                            }
                            placeholder="Product Team"
                            disabled={
                                isCreating
                            }
                            autoComplete="off"
                        />
                    </label>


                    <label className="group-field">
                        <span>
                            Find friends
                        </span>

                        <input
                            id="create-group-search-input"
                            name="searchFriends"
                            type="search"
                            value={
                                searchTerm
                            }
                            onChange={(
                                event
                            ) =>
                                setSearchTerm(
                                    event
                                        .target
                                        .value
                                )
                            }
                            placeholder="Search by name or phone"
                            disabled={
                                isCreating
                            }
                            autoComplete="off"
                        />
                    </label>


                    <div className="group-selection-summary">
                        {
                            selectedPhones.length
                        } selected
                    </div>


                    <div className="group-friend-list">

                        {isLoadingFriends && (
                            <p>
                                Loading friends...
                            </p>
                        )}


                        {isFriendsError && (
                            <p>
                                Unable to load friends.
                            </p>
                        )}


                        {!isLoadingFriends &&
                            !isFriendsError &&
                            filteredFriends.length ===
                                0 && (
                                <p>
                                    No friends found.
                                </p>
                            )}


                        {filteredFriends.map(
                            (friend) => {
                                const phone =
                                    friend
                                        .phone_number;

                                const selected =
                                    selectedPhones.includes(
                                        phone
                                    );

                                const initial =
                                    friend
                                        ?.display_name
                                        ?.trim()
                                        ?.charAt(
                                            0
                                        )
                                        ?.toUpperCase() ||
                                    "?";


                                return (
                                    <label
                                        key={
                                            phone
                                        }
                                        className={
                                            selected
                                                ? "group-friend-option selected"
                                                : "group-friend-option"
                                        }
                                    >
                                        <div className="group-friend-avatar">

                                            {friend.avatar_url ? (
                                                <img
                                                    src={
                                                        friend.avatar_url
                                                    }
                                                    alt=""
                                                />
                                            ) : (
                                                <span>
                                                    {
                                                        initial
                                                    }
                                                </span>
                                            )}

                                        </div>


                                        <div className="group-friend-info">

                                            <strong>
                                                {
                                                    friend.display_name ||
                                                    phone
                                                }
                                            </strong>

                                            <span>
                                                {
                                                    phone
                                                }
                                            </span>

                                        </div>


                                        <input
                                            id={`create-group-friend-${phone}`}
                                            name="selectedFriends"
                                            type="checkbox"
                                            checked={
                                                selected
                                            }
                                            onChange={() =>
                                                toggleFriend(
                                                    phone
                                                )
                                            }
                                            disabled={
                                                isCreating
                                            }
                                        />

                                    </label>
                                );
                            }
                        )}

                    </div>


                    {formError && (
                        <p
                            className="group-form-error"
                            role="alert"
                        >
                            {formError}
                        </p>
                    )}


                    <div className="group-modal-actions">

                        <button
                            type="button"
                            onClick={
                                handleClose
                            }
                            disabled={
                                isCreating
                            }
                        >
                            Cancel
                        </button>


                        <button
                            type="submit"
                            disabled={
                                isCreating ||
                                !groupName.trim() ||
                                selectedPhones.length ===
                                    0
                            }
                        >
                            {isCreating
                                ? "Creating..."
                                : "Create Group"}
                        </button>

                    </div>

                </form>
            </div>
        </div>
    );
}


export default CreateGroupModal;
