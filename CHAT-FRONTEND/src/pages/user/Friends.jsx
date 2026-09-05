import { useState } from "react";
import "./Friends.css";
import { useNavigate } from "react-router-dom";
import { useSearchUsersQuery } from "../../api/userApi";
import {
    useGetFriendRequestsQuery,
    useSendFriendRequestMutation,
    useAcceptFriendRequestMutation,
    useRejectFriendRequestMutation,
    useDeleteFriendRequestMutation,
} from "../../api/friendRequestApi";
import { useCreateDirectConversationMutation } from "../../api/chatApi";
import UserCard from "../../components/user/UserCard";
import { useAuth } from "../../hooks/useAuth";
import useDebounce from "../../hooks/useDebounce";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import { isSameUser } from "../../utils/userIdentity";
import { getFriendshipState } from "../../utils/friendship";

function Friends() {
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();

    const [searchTerm, setSearchTerm] = useState("");
    const [activeFriendAction, setActiveFriendAction] = useState(null);
    const [friendActionError, setFriendActionError] = useState("");

    const debouncedSearchTerm = useDebounce(searchTerm, 500);
    const normalizedInput = searchTerm.trim();
    const normalizedSearchTerm = debouncedSearchTerm.trim();

    const isInputEligible = normalizedInput.length >= 2;
    const shouldSearch = normalizedSearchTerm.length >= 2;
    const isDebouncing = isInputEligible && normalizedInput !== normalizedSearchTerm;
    const isDisplayingActiveQuery = isInputEligible && !isDebouncing && shouldSearch;

    const {
        currentData: currentUsers,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useSearchUsersQuery(normalizedSearchTerm, {
        skip: !shouldSearch,
    });

    const {
        data: friendRequests = [],
        isLoading: areFriendRequestsLoading,
    } = useGetFriendRequestsQuery({
        type: "all",
    });

    const [sendFriendRequest] = useSendFriendRequestMutation();
    const [acceptFriendRequest] = useAcceptFriendRequestMutation();
    const [rejectFriendRequest] = useRejectFriendRequestMutation();
    const [deleteFriendRequest] = useDeleteFriendRequestMutation();
    const [createDirectConversation] = useCreateDirectConversationMutation();

    const rawUsers = Array.isArray(currentUsers) ? currentUsers : [];
    const users = rawUsers.filter((searchUser) => !isSameUser(searchUser, currentUser));
    const searchErrorMessage = getApiErrorMessage(error, "Unable to search users right now.");

    const handleSearchChange = (event) => {
        setSearchTerm(event.target.value);
    };

    const handleClearSearch = () => {
        setSearchTerm("");
    };

    const handleViewProfile = (user) => {
        const phoneNumber = user?.phone_number;
        if (!phoneNumber) return;
        navigate(`/users/${encodeURIComponent(phoneNumber)}`);
    };

    const handleMessageFriend = async (user) => {
        const receiver = user?.phone_number;
        if (!receiver) return;

        try {
            setFriendActionError("");
            const res = await createDirectConversation(receiver).unwrap();
            const chatId = res?.conversation?.id;
            if (chatId) {
                navigate(`/chat?id=${chatId}`);
            }
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(err, "Failed to start conversation.")
            );
        }
    };

    const handleAddFriend = async (user) => {
        const receiver = user?.phone_number;
        if (!receiver) return;

        try {
            setFriendActionError("");
            setActiveFriendAction({
                type: "send",
                userPhone: receiver,
            });

            await sendFriendRequest(receiver).unwrap();
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(err, "Failed to send friend request.")
            );
        } finally {
            setActiveFriendAction(null);
        }
    };

    const handleAcceptRequest = async (request) => {
        if (!request?.id) return;

        try {
            setFriendActionError("");
            setActiveFriendAction({
                type: "accept",
                requestId: request.id,
            });

            await acceptFriendRequest(request.id).unwrap();
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(err, "Failed to accept friend request.")
            );
        } finally {
            setActiveFriendAction(null);
        }
    };

    const handleRejectRequest = async (request) => {
        if (!request?.id) return;

        try {
            setFriendActionError("");
            setActiveFriendAction({
                type: "reject",
                requestId: request.id,
            });

            await rejectFriendRequest(request.id).unwrap();
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(err, "Failed to reject friend request.")
            );
        } finally {
            setActiveFriendAction(null);
        }
    };

    const handleDeleteFriendRequest = async (request) => {
        if (!request?.id) return;

        try {
            setFriendActionError("");
            setActiveFriendAction({
                type: "delete",
                requestId: request.id,
            });

            await deleteFriendRequest(request.id).unwrap();
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(err, "Failed to update friend relationship.")
            );
        } finally {
            setActiveFriendAction(null);
        }
    };

    const isEmptySearch = normalizedInput.length === 0;
    const isSearchTooShort = normalizedInput.length > 0 && normalizedInput.length < 2;
    const hasResults = users.length > 0;
    const showInitialLoading = isDisplayingActiveQuery && !hasResults && (isLoading || isFetching);
    const showSearchError = isDisplayingActiveQuery && isError;
    const hasNoResults = isDisplayingActiveQuery && !isLoading && !isFetching && !isError && !hasResults;
    const showResults = isDisplayingActiveQuery && !isError && hasResults;

    return (
        <div className="user-search-page-container">
            {/* Top Header Bar */}
            <div className="user-search-header-bar">
                {/* Left: Find People Title */}
                <div className="user-search-header-left">
                    <h1 className="user-search-title">Find People</h1>
                </div>

                {/* Center: Subtitle */}
                <div className="user-search-header-center">
                    <p className="user-search-subtitle">
                        Search for users and connect with people.
                    </p>
                </div>

                {/* Right: Empty Placeholder */}
                <div className="user-search-header-right" />
            </div>

            {/* Search Input Bar */}
            <div className="user-search-box">
                <div className="user-search-input-wrapper">
                    <span className="user-search-icon" aria-hidden="true">
                        🔍
                    </span>

                    <input
                        id="friends-search-input"
                        name="searchUsers"
                        type="search"
                        value={searchTerm}
                        onChange={handleSearchChange}
                        placeholder="Search by name, username, or phone..."
                        className="user-search-input"
                        autoComplete="off"
                        aria-label="Search users"
                    />

                    {searchTerm && (
                        <button
                            type="button"
                            className="user-search-clear"
                            onClick={handleClearSearch}
                            aria-label="Clear search"
                        >
                            ×
                        </button>
                    )}
                </div>

                {isSearchTooShort && (
                    <p className="user-search-hint">
                        Enter at least 2 characters to search.
                    </p>
                )}

                {isDebouncing && (
                    <p className="user-search-hint">
                        Search will start after you stop typing.
                    </p>
                )}
            </div>

            {/* Main Content Area */}
            <div className="user-search-main-content">
                {friendActionError && (
                    <div className="user-search-action-error" role="alert">
                        ⚠️ {friendActionError}
                    </div>
                )}

                {isEmptySearch && (
                    <div className="user-search-empty">
                        <div className="user-search-empty-icon" aria-hidden="true">
                            👥
                        </div>
                        <h3>Find people</h3>
                        <p>Start typing a name, username, or phone number.</p>
                    </div>
                )}

                {isSearchTooShort && (
                    <div className="user-search-empty">
                        <div className="user-search-empty-icon" aria-hidden="true">
                            🔍
                        </div>
                        <h3>Keep typing</h3>
                        <p>Enter at least 2 characters to search.</p>
                    </div>
                )}

                {isDebouncing && (
                    <div className="user-search-pending">
                        <div className="user-search-spinner" />
                        <p>Preparing search...</p>
                    </div>
                )}

                {showInitialLoading && (
                    <div className="user-search-loading">
                        <div className="user-search-spinner" />
                        <p>Searching users...</p>
                    </div>
                )}

                {showSearchError && (
                    <div className="user-search-error" role="alert">
                        <h3>Search failed</h3>
                        <p>{searchErrorMessage}</p>
                        <button
                            type="button"
                            className="user-search-retry"
                            onClick={() => refetch()}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {hasNoResults && (
                    <div className="user-search-empty">
                        <div className="user-search-empty-icon" aria-hidden="true">
                            🔎
                        </div>
                        <h3>No users found</h3>
                        <p>
                            No users matched <strong>"{normalizedSearchTerm}"</strong>
                        </p>
                    </div>
                )}

                {showResults && (
                    <div className="user-search-results">
                        <div className="user-search-results-header">
                            <div>
                                <h2>Search Results</h2>
                                <p className="user-search-results-query">
                                    Results for <strong>"{normalizedSearchTerm}"</strong>
                                </p>
                            </div>

                            {isFetching && (
                                <span className="user-search-fetching">
                                    <span
                                        className="user-search-fetching-dot"
                                        aria-hidden="true"
                                    />
                                    Updating...
                                </span>
                            )}
                        </div>

                        <div className="user-search-results-list">
                            {users.map((user) => {
                                const { state, request } = getFriendshipState({
                                    requests: friendRequests,
                                    currentUserPhone: currentUser?.phone_number,
                                    otherUserPhone: user?.phone_number,
                                });

                                const isThisUserLoading =
                                    (activeFriendAction?.userPhone &&
                                        activeFriendAction.userPhone === user?.phone_number) ||
                                    (activeFriendAction?.requestId &&
                                        activeFriendAction.requestId === request?.id);

                                return (
                                    <UserCard
                                        key={user?.id ?? user?.phone_number ?? user?.email}
                                        user={user}
                                        onViewProfile={handleViewProfile}
                                        friendshipState={state}
                                        friendRequest={request}
                                        friendActionLoading={Boolean(isThisUserLoading)}
                                        onAddFriend={handleAddFriend}
                                        onMessage={handleMessageFriend}
                                        onAcceptFriend={handleAcceptRequest}
                                        onRejectFriend={handleRejectRequest}
                                        onCancelFriend={handleDeleteFriendRequest}
                                        onUnfriend={handleDeleteFriendRequest}
                                        disableAddFriend={areFriendRequestsLoading}
                                    />
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Friends;
