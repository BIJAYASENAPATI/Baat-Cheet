import { useState, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import "./UserProfile.css";

import {
    useNavigate,
    useParams,
} from "react-router-dom";

import {
    useGetUserProfileQuery,
} from "../../api/userApi";

import {
    useGetContactsQuery,
} from "../../api/contactApi";

import EditContactModal from "../../components/friends/EditContactModal";
import MediaGalleryModal, { getDeletedForMeSet } from "../../components/chat/MediaGalleryModal";

import {
    useGetFriendRequestsQuery,
    useSendFriendRequestMutation,
    useAcceptFriendRequestMutation,
    useRejectFriendRequestMutation,
    useDeleteFriendRequestMutation,
} from "../../api/friendRequestApi";

import {
    useGetBlockedUsersQuery,
    useBlockUserMutation,
    useUnblockUserMutation,
} from "../../api/blockApi";

import {
    useCreateDirectConversationMutation,
    useGetConversationsQuery,
    useMuteChatMutation,
    useUnmuteChatMutation,
} from "../../api/chatApi";

import {
    useGetMessagesQuery,
} from "../../api/messageApi";

import { useStartAudioCall } from "../../hooks/useStartAudioCall";
import { useStartVideoCall } from "../../hooks/useStartVideoCall";

import { useAuth }
    from "../../hooks/useAuth";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

import {
    isSameUser,
} from "../../utils/userIdentity";

import {
    getFriendshipState,
    FRIENDSHIP_STATE,
} from "../../utils/friendship";

import {
    isUserBlocked,
} from "../../utils/blockHelpers";

import {
    formatLastSeen,
} from "../../utils/chatHelpers";


function UserProfile() {

    const navigate =
        useNavigate();


    const {
        phoneNumber,
    } =
        useParams();


    const {
        user: currentUser,
    } =
        useAuth();


    const [
        friendActionError,
        setFriendActionError,
    ] = useState("");


    const [
        isActionLoading,
        setIsActionLoading,
    ] = useState(false);


    const decodedPhoneNumber = (() => {

        if (!phoneNumber) {
            return "";
        }


        try {

            return decodeURIComponent(
                phoneNumber
            );

        } catch {

            return phoneNumber;
        }

    })();


    const shouldFetch =
        Boolean(
            decodedPhoneNumber
        );


    const {

        currentData: user,

        isLoading,
        isFetching,
        isError,
        error,
        refetch,

    } =
        useGetUserProfileQuery(
            decodedPhoneNumber,
            {
                skip:
                    !shouldFetch,
            }
        );


    const {
        data: friendRequests = [],
    } =
        useGetFriendRequestsQuery({
            type: "all",
        });


    const {
        data: blockedList = [],
    } =
        useGetBlockedUsersQuery();


    const [
        sendFriendRequest,
    ] =
        useSendFriendRequestMutation();


    const [
        acceptFriendRequest,
    ] =
        useAcceptFriendRequestMutation();


    const [
        rejectFriendRequest,
    ] =
        useRejectFriendRequestMutation();


    const [
        deleteFriendRequest,
    ] =
        useDeleteFriendRequestMutation();


    const [
        blockUser,
    ] =
        useBlockUserMutation();


    const [
        unblockUser,
    ] =
        useUnblockUserMutation();

    const [
        createDirectConversation,
    ] =
        useCreateDirectConversationMutation();


    const isOwnProfile =
        isSameUser(
            user,
            currentUser
        );


    const isBlocked =
        isUserBlocked(
            blockedList,
            user?.phone_number
        );


    const {
        state: friendshipState,
        request: friendshipRequest,
    } =
        getFriendshipState({
            requests: friendRequests,
            currentUserPhone: currentUser?.phone_number,
            otherUserPhone: user?.phone_number,
        });

    const isFriend = friendshipState === FRIENDSHIP_STATE.FRIENDS || user?.is_friend === true;

    const targetPhone = user?.phone_number || decodedPhoneNumber;
    const realtimePresence = useSelector((state) => (targetPhone ? state.presence?.byPhone?.[targetPhone] : null));

    const isUserOnline = realtimePresence !== undefined && realtimePresence !== null
        ? realtimePresence.is_online
        : Boolean(user?.is_online);

    const userLastSeen = realtimePresence?.last_seen !== undefined && realtimePresence?.last_seen !== null
        ? realtimePresence.last_seen
        : user?.last_seen;

    // Live ticker to automatically update relative last seen (e.g. from "just now" to "today at ...")
    const [, setTimeTick] = useState(0);
    useEffect(() => {
        if (isUserOnline || !userLastSeen || !isFriend) return;
        const interval = setInterval(() => {
            setTimeTick((t) => t + 1);
        }, 10000); // Ticks every 10 seconds
        return () => clearInterval(interval);
    }, [isUserOnline, userLastSeen, isFriend]);


    const [showMenu, setShowMenu] = useState(false);
    const [isEditContactOpen, setIsEditContactOpen] = useState(false);
    const menuRef = useRef(null);

    const { data: contactsData } = useGetContactsQuery();
    const savedContactName = user?.phone_number ? contactsData?.contactMap?.[user.phone_number] : "";

    const { startAudioCall } = useStartAudioCall();
    const { startVideoCall } = useStartVideoCall();

    const { data: conversations = [] } = useGetConversationsQuery(undefined, {
        skip: !user?.phone_number,
    });

    const activeConversation = conversations.find(
        (c) =>
            c.receiver_phone === user?.phone_number ||
            c.phone_number === user?.phone_number ||
            c.participants?.some(
                (p) =>
                    p.phone_number === user?.phone_number ||
                    p.user_id === user?.phone_number
            )
    );

    const conversationChatId = activeConversation?.id;

    const [isMediaGalleryOpen, setIsMediaGalleryOpen] = useState(false);
    const [activeLightboxItem, setActiveLightboxItem] = useState(null);

    const { data: chatMessages = [] } = useGetMessagesQuery(
        { chatId: conversationChatId },
        { skip: !conversationChatId }
    );

    const deletedSet = getDeletedForMeSet(currentUser?.phone_number);

    const mediaItems = chatMessages.filter(
        (msg) =>
            !deletedSet.has(Number(msg.id)) &&
            (msg.type === "IMAGE" ||
                msg.type === "VIDEO" ||
                msg.type === "FILE" ||
                Boolean(msg.media_url || msg.file_url || msg.url))
    );

    const [muteChat] = useMuteChatMutation();
    const [unmuteChat] = useUnmuteChatMutation();

    const isMuted = activeConversation?.is_muted || false;

    useEffect(() => {
        function handleClickOutside(event) {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowMenu(false);
            }
        }
        if (showMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showMenu]);

    const errorMessage =
        getApiErrorMessage(
            error,
            "Unable to load this user's profile."
        );


    const displayName =
        savedContactName ||
        user?.display_name ||
        user?.phone_number ||
        "Unknown User";


    const initial =
        displayName
            .trim()
            .charAt(0)
            .toUpperCase() ||
        "U";


    const handleBack = () => {

        navigate(-1);
    };


    const handleOpenOwnProfile = () => {

        navigate(
            "/profile"
        );
    };


    const handleStartChat = async () => {
        if (!user?.phone_number) return;
        try {
            setFriendActionError("");
            setIsActionLoading(true);
            const res = await createDirectConversation(user.phone_number).unwrap();
            const chatId = res?.conversation?.id;
            if (chatId) {
                navigate(`/chat?id=${chatId}`);
            }
        } catch (err) {
            setFriendActionError(
                getApiErrorMessage(
                    err,
                    "Failed to start conversation."
                )
            );
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleAudioCall = async () => {
        if (!user?.phone_number) return;
        try {
            setFriendActionError("");
            setIsActionLoading(true);
            let chat = activeConversation;
            if (!chat) {
                const res = await createDirectConversation(user.phone_number).unwrap();
                chat = res?.conversation;
            }
            if (chat) {
                await startAudioCall({ chat, recipient: user });
            }
        } catch (err) {
            setFriendActionError(getApiErrorMessage(err, "Failed to start audio call."));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleVideoCall = async () => {
        if (!user?.phone_number) return;
        try {
            setFriendActionError("");
            setIsActionLoading(true);
            let chat = activeConversation;
            if (!chat) {
                const res = await createDirectConversation(user.phone_number).unwrap();
                chat = res?.conversation;
            }
            if (chat) {
                await startVideoCall({ chat, recipient: user });
            }
        } catch (err) {
            setFriendActionError(getApiErrorMessage(err, "Failed to start video call."));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleSearchChat = async () => {
        if (!user?.phone_number) return;
        try {
            setFriendActionError("");
            setIsActionLoading(true);
            let chatId = conversationChatId;
            if (!chatId) {
                const res = await createDirectConversation(user.phone_number).unwrap();
                chatId = res?.conversation?.id;
            }
            if (chatId) {
                navigate(`/chat?id=${chatId}&search=true`);
            }
        } catch (err) {
            setFriendActionError(getApiErrorMessage(err, "Failed to open chat search."));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleToggleMute = async () => {
        if (!conversationChatId) return;
        try {
            if (isMuted) {
                await unmuteChat(conversationChatId).unwrap();
            } else {
                await muteChat({ chatId: conversationChatId, duration: "8h" }).unwrap();
            }
        } catch (err) {
            console.error("Mute action failed:", err);
        }
    };


    const handleAddFriend = async () => {

        if (!user?.phone_number) {
            return;
        }


        try {

            setFriendActionError("");
            setIsActionLoading(true);

            await sendFriendRequest(
                user.phone_number
            ).unwrap();

        } catch (err) {

            setFriendActionError(
                getApiErrorMessage(
                    err,
                    "Failed to send friend request."
                )
            );

        } finally {

            setIsActionLoading(false);
        }
    };


    const handleAcceptRequest = async () => {

        if (!friendshipRequest?.id) {
            return;
        }


        try {

            setFriendActionError("");
            setIsActionLoading(true);

            await acceptFriendRequest(
                friendshipRequest.id
            ).unwrap();

        } catch (err) {

            setFriendActionError(
                getApiErrorMessage(
                    err,
                    "Failed to accept friend request."
                )
            );

        } finally {

            setIsActionLoading(false);
        }
    };


    const handleRejectRequest = async () => {

        if (!friendshipRequest?.id) {
            return;
        }


        try {

            setFriendActionError("");
            setIsActionLoading(true);

            await rejectFriendRequest(
                friendshipRequest.id
            ).unwrap();

        } catch (err) {

            setFriendActionError(
                getApiErrorMessage(
                    err,
                    "Failed to reject friend request."
                )
            );

        } finally {

            setIsActionLoading(false);
        }
    };


    const handleRemoveFriendship = async () => {

        if (!friendshipRequest?.id) {
            return;
        }


        try {

            setFriendActionError("");
            setIsActionLoading(true);

            await deleteFriendRequest(
                friendshipRequest.id
            ).unwrap();

        } catch (err) {

            setFriendActionError(
                getApiErrorMessage(
                    err,
                    "Failed to update friend relationship."
                )
            );

        } finally {

            setIsActionLoading(false);
        }
    };


    const handleToggleBlock = async () => {

        if (!user?.phone_number) {
            return;
        }


        try {

            setFriendActionError("");
            setIsActionLoading(true);

            if (isBlocked) {
                await unblockUser(user.phone_number).unwrap();
            } else {
                await blockUser(user.phone_number).unwrap();
            }

        } catch (err) {

            setFriendActionError(
                getApiErrorMessage(
                    err,
                    isBlocked
                        ? "Failed to unblock user."
                        : "Failed to block user."
                )
            );

        } finally {

            setIsActionLoading(false);
        }
    };


    if (!shouldFetch) {

        return (

            <section className="public-profile-page">

                <div className="public-profile-error">

                    <h2>
                        Invalid profile
                    </h2>

                    <p>
                        No user identifier was provided.
                    </p>

                    <button
                        type="button"
                        onClick={
                            handleBack
                        }
                    >
                        Go Back
                    </button>

                </div>

            </section>
        );
    }


    if (isLoading) {

        return (

            <section className="public-profile-page">

                <div className="public-profile-loading">

                    <div className="user-search-spinner" />

                    <p>
                        Loading profile...
                    </p>

                </div>

            </section>
        );
    }


    if (isError) {

        const status =
            error?.status;


        const isNotFound =
            status === 404;


        return (

            <section className="public-profile-page">

                <div
                    className="public-profile-error"
                    role="alert"
                >

                    <h2>
                        {
                            isNotFound
                                ? "User not found"
                                : "Unable to load profile"
                        }
                    </h2>


                    <p>
                        {
                            isNotFound
                                ? "The user you are looking for could not be found."
                                : errorMessage
                        }
                    </p>


                    <div className="public-profile-error-actions">

                        <button
                            type="button"
                            onClick={
                                handleBack
                            }
                            className="public-profile-secondary-button"
                        >
                            Go Back
                        </button>


                        {
                            !isNotFound && (

                                <button
                                    type="button"
                                    onClick={() =>
                                        refetch()
                                    }
                                    className="public-profile-primary-button"
                                >
                                    Try Again
                                </button>
                            )
                        }

                    </div>

                </div>

            </section>
        );
    }


    if (!user) {

        return (

            <section className="public-profile-page">

                <div className="public-profile-error">

                    <h2>
                        Profile unavailable
                    </h2>

                    <p>
                        No profile information was returned.
                    </p>

                    <button
                        type="button"
                        onClick={
                            handleBack
                        }
                    >
                        Go Back
                    </button>

                </div>

            </section>
        );
    }


    return (

        <section className="public-profile-page">
            {/* Top Header Bar */}
            <div className="public-profile-header-bar">
                <div className="public-profile-header-left">
                    <button
                        type="button"
                        onClick={handleBack}
                        className="public-profile-back"
                        aria-label="Go back"
                    >
                        ← Back
                    </button>
                    <h1 className="public-profile-title">User Profile</h1>
                </div>

                <div className="public-profile-header-center">
                    <p className="public-profile-subtitle">View user profile details & actions</p>
                </div>

                <div className="public-profile-header-right">
                    {!isOwnProfile && (
                        <div className="public-profile-menu-container" ref={menuRef}>
                            <button
                                type="button"
                                className="public-profile-menu-trigger"
                                title="More options"
                                onClick={() => setShowMenu((prev) => !prev)}
                            >
                                ⋮
                            </button>
                            {showMenu && (
                                <div className="public-profile-dropdown-menu">
                                    <button
                                        type="button"
                                        className="public-profile-dropdown-item"
                                        onClick={() => {
                                            setShowMenu(false);
                                            setIsEditContactOpen(true);
                                        }}
                                    >
                                        <span>✏️</span>
                                        <span>Edit Contact Name</span>
                                    </button>

                                    {friendshipState === FRIENDSHIP_STATE.NONE && (
                                        <button
                                            type="button"
                                            className="public-profile-dropdown-item"
                                            onClick={() => {
                                                setShowMenu(false);
                                                handleAddFriend();
                                            }}
                                            disabled={isActionLoading}
                                        >
                                            <span>➕</span>
                                            <span>{isActionLoading ? "Sending..." : "Add Friend"}</span>
                                        </button>
                                    )}

                                    {friendshipState === FRIENDSHIP_STATE.OUTGOING_PENDING && (
                                        <button
                                            type="button"
                                            className="public-profile-dropdown-item"
                                            onClick={() => {
                                                setShowMenu(false);
                                                handleRemoveFriendship();
                                            }}
                                            disabled={isActionLoading}
                                        >
                                            <span>⏳</span>
                                            <span>{isActionLoading ? "Cancelling..." : "Cancel Request"}</span>
                                        </button>
                                    )}

                                    {friendshipState === FRIENDSHIP_STATE.INCOMING_PENDING && (
                                        <button
                                            type="button"
                                            className="public-profile-dropdown-item"
                                            onClick={() => {
                                                setShowMenu(false);
                                                handleAcceptRequest();
                                            }}
                                            disabled={isActionLoading}
                                        >
                                            <span>✅</span>
                                            <span>{isActionLoading ? "Accepting..." : "Accept Request"}</span>
                                        </button>
                                    )}

                                    {friendshipState === FRIENDSHIP_STATE.FRIENDS && (
                                        <button
                                            type="button"
                                            className="public-profile-dropdown-item danger"
                                            onClick={() => {
                                                setShowMenu(false);
                                                handleRemoveFriendship();
                                            }}
                                            disabled={isActionLoading}
                                        >
                                            <span>👥</span>
                                            <span>{isActionLoading ? "Removing..." : "Unfriend User"}</span>
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        className="public-profile-dropdown-item danger"
                                        onClick={() => {
                                            setShowMenu(false);
                                            handleToggleBlock();
                                        }}
                                        disabled={isActionLoading}
                                    >
                                        <span>{isBlocked ? "🟢" : "🚫"}</span>
                                        <span>
                                            {isActionLoading
                                                ? "Working..."
                                                : isBlocked
                                                ? "Unblock User"
                                                : "Block User"}
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content Body */}
            <div className="public-profile-main-content">
                {friendActionError && (
                    <div className="user-search-action-error" role="alert">
                        {friendActionError}
                    </div>
                )}

                <div className="public-profile-card">
                    {/* 1. Large Top Centered Avatar with Status Dot */}
                    <div className="public-profile-avatar-wrapper">
                        <div className="public-profile-avatar">
                            {user?.avatar_url ? (
                                <img
                                    src={user.avatar_url}
                                    alt={`${displayName} avatar`}
                                    crossOrigin="anonymous"
                                    referrerPolicy="no-referrer"
                                />
                            ) : (
                                <span>{initial}</span>
                            )}
                        </div>
                        {isUserOnline !== undefined && (
                            <span
                                className={`public-profile-online-dot ${isUserOnline ? "online" : "offline"}`}
                                title={isUserOnline ? "Online" : "Offline"}
                            />
                        )}
                    </div>

                    {/* 2. Responsive Profile Details Header */}
                    <div className="public-profile-details">
                        <div className="public-profile-name-row">
                            <h1>{displayName}</h1>
                            {isOwnProfile && <span className="public-profile-you">You</span>}
                            {isBlocked && <span className="public-profile-blocked-label">Blocked</span>}
                        </div>

                        <p className="public-profile-bio">
                            "{user?.status_bio || "Hey there! I am using Chat"}"
                        </p>

                        <div className="public-profile-info-pills">
                            {user?.phone_number && (
                                <div className="public-profile-pill">
                                    <span className="pill-icon">📱</span>
                                    <span className="pill-text">{user.phone_number}</span>
                                </div>
                            )}

                            {user?.email && (
                                <div className="public-profile-pill">
                                    <span className="pill-icon">✉️</span>
                                    <span className="pill-text">{user.email}</span>
                                </div>
                            )}

                            {isUserOnline !== undefined && (
                                <div className={`public-profile-pill status-pill ${isUserOnline ? "online" : "offline"}`}>
                                    <span className="status-dot-icon">{isUserOnline ? "🟢" : "⚪"}</span>
                                    <span className="pill-text">
                                        {isUserOnline
                                            ? "Online"
                                            : (isFriend && userLastSeen ? formatLastSeen(userLastSeen) : "Offline")}
                                    </span>
                                </div>
                            )}
                        </div>

                        {isFetching && (
                            <p className="public-profile-updating">
                                Updating profile...
                            </p>
                        )}
                    </div>

                    {/* 3. Action Icons Bar (Audio, Video, Message, Search) */}
                    {!isOwnProfile && (
                        <div className="public-profile-wa-actions">
                            <button
                                type="button"
                                className="public-profile-wa-action-btn"
                                onClick={handleAudioCall}
                                disabled={isActionLoading}
                                title="Audio Call"
                            >
                                <div className="public-profile-wa-action-icon">📞</div>
                                <span className="public-profile-wa-action-label">Audio</span>
                            </button>

                            <button
                                type="button"
                                className="public-profile-wa-action-btn"
                                onClick={handleVideoCall}
                                disabled={isActionLoading}
                                title="Video Call"
                            >
                                <div className="public-profile-wa-action-icon">📹</div>
                                <span className="public-profile-wa-action-label">Video</span>
                            </button>

                            <button
                                type="button"
                                className="public-profile-wa-action-btn"
                                onClick={handleStartChat}
                                disabled={isActionLoading}
                                title="Message"
                            >
                                <div className="public-profile-wa-action-icon green">💬</div>
                                <span className="public-profile-wa-action-label">Message</span>
                            </button>

                            <button
                                type="button"
                                className="public-profile-wa-action-btn"
                                onClick={handleSearchChat}
                                disabled={isActionLoading}
                                title="Search Chat"
                            >
                                <div className="public-profile-wa-action-icon">🔍</div>
                                <span className="public-profile-wa-action-label">Search</span>
                            </button>
                        </div>
                    )}

                    {/* 4. Media, links, and docs Section */}
                    <div className="public-profile-section media-section">
                        <div
                            className="public-profile-section-header"
                            onClick={() => setIsMediaGalleryOpen(true)}
                            title="View shared media"
                        >
                            <div className="public-profile-section-header-left">
                                <span className="media-section-icon">🖼️</span>
                                <span className="media-section-title">Media, links, and docs</span>
                            </div>
                            <span className="public-profile-section-count">
                                {mediaItems.length > 0 ? `${mediaItems.length} ›` : "0 ›"}
                            </span>
                        </div>

                        <div className="public-profile-media-scroll">
                            {mediaItems.length > 0 ? (
                                mediaItems.slice(0, 10).map((item, idx) => (
                                    <div
                                        key={item.id || idx}
                                        className="public-profile-media-thumb"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveLightboxItem(item);
                                        }}
                                        title="Click to view media"
                                    >
                                        {item.type === "IMAGE" || (item.file_type && item.file_type.startsWith("image/")) || (item.content && item.content.startsWith("http") && item.type !== "VIDEO") ? (
                                            <img
                                                src={item.file_url || item.url || item.content}
                                                alt="Shared Media"
                                            />
                                        ) : item.type === "VIDEO" || (item.file_type && item.file_type.startsWith("video/")) ? (
                                            <div className="public-profile-video-thumb">
                                                <video src={item.file_url || item.url || item.content} />
                                                <span className="video-duration-tag">▶ Video</span>
                                            </div>
                                        ) : (
                                            <div className="public-profile-doc-thumb">
                                                <span>📄</span>
                                                <span className="doc-name">{item.content || "Document"}</span>
                                            </div>
                                        )}
                                    </div>
                                ))
                            ) : (
                                <div className="public-profile-media-empty">
                                    <span>📷 No media, links, or docs shared yet</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

        <EditContactModal
                isOpen={isEditContactOpen}
                onClose={() => setIsEditContactOpen(false)}
                contactPhone={user?.phone_number}
                currentSavedName={savedContactName}
                defaultName={user?.display_name}
            />

        <MediaGalleryModal
                isOpen={isMediaGalleryOpen}
                onClose={() => setIsMediaGalleryOpen(false)}
                chatId={conversationChatId}
                contactName={displayName}
            />

        {/* Lightbox Modal for Direct Thumbnail Preview */}
        {activeLightboxItem && (
            <div className="public-profile-lightbox-overlay" onClick={() => setActiveLightboxItem(null)}>
                <div className="public-profile-lightbox-container" onClick={(e) => e.stopPropagation()}>
                    <button
                        type="button"
                        className="public-profile-lightbox-close"
                        onClick={() => setActiveLightboxItem(null)}
                        title="Close preview"
                    >
                        ✕
                    </button>
                    <div className="public-profile-lightbox-content">
                        {activeLightboxItem.type === "IMAGE" || (activeLightboxItem.file_type && activeLightboxItem.file_type.startsWith("image/")) || (activeLightboxItem.content && activeLightboxItem.content.startsWith("http") && activeLightboxItem.type !== "VIDEO" && activeLightboxItem.type !== "FILE") ? (
                            <img
                                src={activeLightboxItem.file_url || activeLightboxItem.url || activeLightboxItem.content}
                                alt="Media Preview"
                            />
                        ) : activeLightboxItem.type === "VIDEO" || (activeLightboxItem.file_type && activeLightboxItem.file_type.startsWith("video/")) ? (
                            <video
                                src={activeLightboxItem.file_url || activeLightboxItem.url || activeLightboxItem.content}
                                controls
                                autoPlay
                            />
                        ) : (
                            <div className="public-profile-lightbox-doc">
                                <span style={{ fontSize: "3rem" }}>📄</span>
                                <p>{activeLightboxItem.content || "Document File"}</p>
                                <a
                                    href={activeLightboxItem.file_url || activeLightboxItem.url || activeLightboxItem.content}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="public-profile-doc-open-btn"
                                >
                                    Open File
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        </section>
    );
}


export default UserProfile;
