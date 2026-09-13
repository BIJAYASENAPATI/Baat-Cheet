import { useState, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useGetContactsQuery } from "../../api/contactApi";
import {
    getChatDisplayData,
    getCurrentParticipantSettings,
    getOtherParticipant,
} from "../../utils/chatHelpers";
import "./ChatListItem.css";

function ChatListItem({
    chat,
    currentUser,
    selected = false,
    isChatSelected = false,
    isSelectionMode = false,
    unreadCount = 0,
    onSelect,
    onStartSelection,
    onToggleSelect,
    onPin,
    onUnpin,
    onFavourite,
    onUnfavourite,
    onMute,
    onUnmute,
    onArchive,
    onMarkAsRead,
    onMarkAsUnread,
    onClear,
    onDelete,
    onBlock,
    onUnblock,
    blockedUsersList = [],
}) {
    const navigate = useNavigate();
    const [showMenu, setShowMenu] = useState(false);
    const [openUpward, setOpenUpward] = useState(false);
    const menuRef = useRef(null);

    const longPressTimerRef = useRef(null);
    const longPressTriggeredRef = useRef(false);
    const pointerStartRef = useRef({ x: 0, y: 0 });

    const LONG_PRESS_MS = 420;
    const MOVE_THRESHOLD = 10;

    const { data: contactsData } = useGetContactsQuery();
    const contactsMap = contactsData?.contactMap || {};

    const {
        title,
        avatarUrl,
        subtitle,
        isGroup,
    } = getChatDisplayData(chat, currentUser, contactsMap);

    const participantSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
    const { isPinned, isMuted, isArchived, isFavourite: isFavSetting } = participantSettings;
    const isFavourite = Boolean(isFavSetting || chat?.is_favourite);
    const isCurrentlyArchived = Boolean(chat?.is_archived || isArchived);

    const initial = title.trim().charAt(0).toUpperCase() || "C";
    const displayUnreadCount = Number(chat?.unread_count ?? chat?.unreadCount ?? unreadCount ?? 0);

    const otherParticipant = !isGroup
        ? getOtherParticipant(chat, currentUser?.phone_number)
        : null;

    const counterpartPhone = otherParticipant?.phone_number;
    const isUserBlocked = Boolean(
        counterpartPhone &&
        blockedUsersList?.some(
            (b) => String(b.blocked) === String(counterpartPhone) || String(b.id) === String(counterpartPhone)
        )
    );

    const realtimePresence = useSelector((state) => (counterpartPhone ? state.presence?.byPhone?.[counterpartPhone] : null));
    const isOnline = !isGroup && counterpartPhone && (
        realtimePresence !== undefined && realtimePresence !== null
            ? realtimePresence.is_online
            : Boolean(otherParticipant?.is_online)
    );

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

    const handlePointerDown = (e) => {
        if (e.pointerType === "mouse") return;

        longPressTriggeredRef.current = false;
        pointerStartRef.current = {
            x: e.clientX,
            y: e.clientY,
        };

        clearTimeout(longPressTimerRef.current);

        longPressTimerRef.current = setTimeout(() => {
            longPressTriggeredRef.current = true;
            if (isSelectionMode) {
                onToggleSelect?.(chat.id);
            } else {
                onStartSelection?.(chat);
            }

            if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                try {
                    if (!navigator.userActivation || navigator.userActivation.hasBeenActive) {
                        navigator.vibrate(30);
                    }
                } catch (_) {}
            }
        }, LONG_PRESS_MS);
    };

    const handlePointerMove = (e) => {
        if (e.pointerType === "mouse") return;
        const dx = Math.abs(e.clientX - pointerStartRef.current.x);
        const dy = Math.abs(e.clientY - pointerStartRef.current.y);

        if (dx > MOVE_THRESHOLD || dy > MOVE_THRESHOLD) {
            clearTimeout(longPressTimerRef.current);
        }
    };

    const handlePointerUp = (e) => {
        if (e.pointerType === "mouse") return;
        clearTimeout(longPressTimerRef.current);
    };

    const handlePointerCancel = (e) => {
        if (e.pointerType === "mouse") return;
        clearTimeout(longPressTimerRef.current);
    };

    useEffect(() => {
        return () => {
            clearTimeout(longPressTimerRef.current);
        };
    }, []);

    const handleItemClick = (e) => {
        if (longPressTriggeredRef.current) {
            e.preventDefault();
            e.stopPropagation();
            longPressTriggeredRef.current = false;
            return;
        }

        if (isSelectionMode) {
            e.preventDefault();
            e.stopPropagation();
            onToggleSelect?.(chat.id);
            return;
        }

        onSelect?.(chat);
    };

    return (
        <div
            ref={menuRef}
            className={`chat-list-item-wrapper ${selected ? "selected" : ""} ${isChatSelected ? "chat-item-selected" : ""} ${showMenu ? "menu-open" : ""}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
        >
            <button
                type="button"
                className={`chat-list-item ${selected ? "selected" : ""} ${isChatSelected ? "chat-item-selected" : ""}`}
                onClick={handleItemClick}
            >
                <div
                    className="chat-list-avatar"
                    onClick={(e) => {
                        if (isSelectionMode) return;
                        if (!isGroup && counterpartPhone) {
                            e.stopPropagation();
                            navigate(`/users/${encodeURIComponent(counterpartPhone)}`);
                        }
                    }}
                    title={!isGroup && counterpartPhone && !isSelectionMode ? "View profile" : ""}
                    style={!isGroup && counterpartPhone && !isSelectionMode ? { cursor: "pointer" } : {}}
                >
                    {avatarUrl ? (
                        <img src={avatarUrl} alt={`${title} avatar`} width="48" height="48" crossOrigin="anonymous" referrerPolicy="no-referrer" />
                    ) : (
                        <span>{isGroup ? "G" : initial}</span>
                    )}
                    {isOnline && !isChatSelected && (
                        <span className="chat-avatar-online-dot" title="Online" />
                    )}
                    {isChatSelected && (
                        <span className="chat-selected-check-badge" title="Selected">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </span>
                    )}
                </div>

                <div className="chat-list-content">
                    <div className="chat-list-title-row">
                        <h3 className="chat-title-text">{title}</h3>
                        <ChatLastMessageTime chatId={chat?.id} fallbackMessage={chat?.last_message || chat?.lastMessage} />
                    </div>

                    <div className="chat-list-subrow">
                        <div className="chat-preview-text">
                            <ChatLastMessagePreview chatId={chat?.id} currentUser={currentUser} fallbackMessage={chat?.last_message || chat?.lastMessage} />
                        </div>

                        <div className="chat-list-indicators">
                            {isPinned && <span className="chat-indicator-icon" title="Pinned">📌</span>}
                            {isFavourite && <span className="chat-indicator-icon" title="Favourite">⭐</span>}
                            {isMuted && <span className="chat-indicator-icon" title="Muted">🔕</span>}
                            {displayUnreadCount > 0 && (
                                <span className="chat-unread-badge">
                                    {displayUnreadCount > 99 ? "99+" : displayUnreadCount}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </button>

            {/* Hover Chevron Trigger Icon */}
            {!isSelectionMode && (
                <button
                    type="button"
                    className={`chat-list-dropdown-trigger ${showMenu ? "active" : ""}`}
                    title="Chat options"
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!showMenu && menuRef.current) {
                            const rect = menuRef.current.getBoundingClientRect();
                            const spaceBelow = window.innerHeight - rect.bottom;
                            setOpenUpward(spaceBelow < 220);
                        }
                        setShowMenu((prev) => !prev);
                    }}
                >
                    <svg viewBox="0 0 18 18" width="16" height="16" fill="currentColor">
                        <path fillRule="evenodd" clipRule="evenodd" d="M3.3 6.3a.75.75 0 0 1 1.06 0L9 10.94l4.64-4.64a.75.75 0 1 1 1.06 1.06l-5.17 5.17a.75.75 0 0 1-1.06 0L3.3 7.36a.75.75 0 0 1 0-1.06z" />
                    </svg>
                </button>
            )}

            {/* WhatsApp Context Dropdown Menu */}
            {showMenu && (
                <div className={`chat-item-dropdown-menu ${openUpward ? "open-up" : ""}`}>
                    {!isGroup && counterpartPhone && (
                        <button
                            type="button"
                            className="chat-dropdown-item"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu(false);
                                navigate(`/users/${encodeURIComponent(counterpartPhone)}`);
                            }}
                        >
                            <span className="dropdown-icon">👤</span>
                            <span>View profile</span>
                        </button>
                    )}

                    <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            onArchive?.(chat);
                        }}
                    >
                        <span className="dropdown-icon">📥</span>
                        <span>{isCurrentlyArchived ? "Unarchive chat" : "Archive chat"}</span>
                    </button>

                    <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            if (isMuted) {
                                onUnmute?.(chat);
                            } else {
                                onMute?.(chat);
                            }
                        }}
                    >
                        <span className="dropdown-icon">{isMuted ? "🔔" : "🔕"}</span>
                        <span>{isMuted ? "Unmute notifications" : "Mute notifications"}</span>
                    </button>

                    <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            if (isFavourite) {
                                onUnfavourite ? onUnfavourite(chat) : onUnpin?.(chat);
                            } else {
                                onFavourite ? onFavourite(chat) : onPin?.(chat);
                            }
                        }}
                    >
                        <span className="dropdown-icon">{isFavourite ? "⭐" : "☆"}</span>
                        <span>{isFavourite ? "Remove from favourites" : "Add to favourites"}</span>
                    </button>

                    <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            if (isPinned) {
                                onUnpin?.(chat);
                            } else {
                                onPin?.(chat);
                            }
                        }}
                    >
                        <span className="dropdown-icon">{isPinned ? "📍" : "📌"}</span>
                        <span>{isPinned ? "Unpin chat" : "Pin chat"}</span>
                    </button>


                    <button
                        type="button"
                        className="chat-dropdown-item"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            if (displayUnreadCount > 0) {
                                onMarkAsRead?.(chat);
                            } else {
                                onMarkAsUnread?.(chat);
                            }
                        }}
                    >
                        <span className="dropdown-icon">✉️</span>
                        <span>{displayUnreadCount > 0 ? "Mark as read" : "Mark as unread"}</span>
                    </button>

                    <div className="chat-dropdown-divider" />

                    {counterpartPhone && (
                        <button
                            type="button"
                            className="chat-dropdown-item danger"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu(false);
                                if (isUserBlocked) {
                                    onUnblock?.(counterpartPhone);
                                } else {
                                    onBlock?.(counterpartPhone);
                                }
                            }}
                        >
                            <span className="dropdown-icon">🚫</span>
                            <span>{isUserBlocked ? "Unblock" : "Block"}</span>
                        </button>
                    )}

                    <button
                        type="button"
                        className="chat-dropdown-item danger"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            onClear?.(chat);
                        }}
                    >
                        <span className="dropdown-icon">⛔</span>
                        <span>Clear chat</span>
                    </button>

                    <button
                        type="button"
                        className="chat-dropdown-item danger"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(false);
                            onDelete?.(chat);
                        }}
                    >
                        <span className="dropdown-icon">🗑️</span>
                        <span>Delete chat</span>
                    </button>
                </div>
            )}
        </div>
    );
}

// Subcomponents for inline timestamp and message preview extraction
import { useGetLatestMessageQuery } from "../../api/chatApi";
import { formatChatTimestamp } from "../../utils/dateHelpers";
import { getMessagePreviewData } from "../../utils/chatHelpers";
import { getSocket } from "../../socket/socketClient";

function MessageStatusIcon({ status }) {
    const s = String(status || "SENT").toUpperCase();
    const isRead = s === "READ" || s === "SEEN";
    const isDelivered = s === "DELIVERED";

    if (isRead || isDelivered) {
        return (
            <span className={`chat-preview-tick ${isRead ? "tick-read" : "tick-delivered"}`} title={isRead ? "Read" : "Delivered"}>
                <svg viewBox="0 0 16 15" width="15" height="15" fill="none">
                    <path
                        fill="currentColor"
                        d="M15.01 3.316l-8.793 8.793-4.217-4.218.895-.895 3.322 3.322 7.898-7.897.895.895zm-3.626 0l-.895-.895-5.267 5.267.895.895 5.267-5.267z"
                    />
                </svg>
            </span>
        );
    }
    return (
        <span className="chat-preview-tick tick-sent" title="Sent">
            <svg viewBox="0 0 16 15" width="15" height="15" fill="none">
                <path
                    fill="currentColor"
                    d="M15.01 3.316l-8.793 8.793-4.217-4.218.895-.895 3.322 3.322 7.898-7.897.895.895z"
                />
            </svg>
        </span>
    );
}

function MessageMediaIcon({ mediaType, callType }) {
    switch (mediaType) {
        case "IMAGE":
            return (
                <span className="chat-preview-media-icon" title="Photo">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M10.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
                        <path d="M2 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1.172a2 2 0 0 1-1.414-.586l-.828-.828A2 2 0 0 0 9.172 2H6.828a2 2 0 0 0-1.414.586l-.828.828A2 2 0 0 1 3.172 4H2zm.5 2a.5.5 0 1 1 0-1 .5.5 0 0 1 0 1zm9 2.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0z" />
                    </svg>
                </span>
            );
        case "VIDEO":
            return (
                <span className="chat-preview-media-icon" title="Video">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M0 4.5A1.5 1.5 0 0 1 1.5 3h7A1.5 1.5 0 0 1 10 4.5v7A1.5 1.5 0 0 1 8.5 13h-7A1.5 1.5 0 0 1 0 11.5v-7z" />
                        <path d="M12.5 5.06a.5.5 0 0 0-.75-.433L10 5.64v4.72l1.75 1.013a.5.5 0 0 0 .75-.433V5.06z" />
                    </svg>
                </span>
            );
        case "AUDIO":
            return (
                <span className="chat-preview-media-icon" title="Audio">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V14h2a.5.5 0 0 1 0 1h-5a.5.5 0 0 1 0-1h2v-1.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z" />
                        <path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1z" />
                    </svg>
                </span>
            );
        case "DOCUMENT":
            return (
                <span className="chat-preview-media-icon" title="Document">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M14 4.5V14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2h5.5L14 4.5zm-3 0A1.5 1.5 0 0 1 9.5 3V1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V4.5h-2z" />
                    </svg>
                </span>
            );
        case "LOCATION":
            return (
                <span className="chat-preview-media-icon" title="Location">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M8 16s6-5.686 6-10A6 6 0 0 0 2 6c0 4.314 6 10 6 10zm0-7a3 3 0 1 1 0-6 3 3 0 0 1 0 6z" />
                    </svg>
                </span>
            );
        case "DELETED":
            return (
                <span className="chat-preview-media-icon deleted" title="Deleted">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
                        <path d="M4.646 4.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708z" />
                    </svg>
                </span>
            );
        case "CALL":
            return (
                <span className="chat-preview-media-icon" title="Call">
                    {callType === "VIDEO" ? (
                        <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                            <path d="M0 4.5A1.5 1.5 0 0 1 1.5 3h7A1.5 1.5 0 0 1 10 4.5v7A1.5 1.5 0 0 1 8.5 13h-7A1.5 1.5 0 0 1 0 11.5v-7z" />
                            <path d="M12.5 5.06a.5.5 0 0 0-.75-.433L10 5.64v4.72l1.75 1.013a.5.5 0 0 0 .75-.433V5.06z" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                            <path d="M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.483.484-.661 1.169-.45 1.77a17.568 17.568 0 0 0 4.168 6.608 17.569 17.569 0 0 0 6.608 4.168c.601.211 1.286.033 1.77-.45l1.034-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.794a.678.678 0 0 0-.58-.122l-2.19.547a1.745 1.745 0 0 1-1.657-.459L5.47 8.046a1.745 1.745 0 0 1-.46-1.657l.548-2.19a.678.678 0 0 0-.122-.58L3.654 1.328z" />
                        </svg>
                    )}
                </span>
            );
        case "POLL":
            return (
                <span className="chat-preview-media-icon" title="Poll">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M4 11H2v3h2v-3zm5-4H7v7h2V7zm5-5h-2v12h2V2z" />
                    </svg>
                </span>
            );
        default:
            return null;
    }
}

function ChatLastMessageTime({ chatId, fallbackMessage }) {
    const message = fallbackMessage;
    if (!message?.created_at) return null;
    return <span className="chat-list-time">{formatChatTimestamp(message.created_at)}</span>;
}

function ChatLastMessagePreview({ chatId, currentUser: propUser, fallbackMessage }) {
    const [isTyping, setIsTyping] = useState(false);
    const authUser = useSelector((state) => state.auth?.user);
    const currentUser = propUser || authUser;
    const message = fallbackMessage;

    useEffect(() => {
        if (!chatId) return;

        const socket = getSocket();
        if (!socket) return;

        let timeoutId = null;

        const handleTypingEvent = (data) => {
            if (String(data?.chat_id) === String(chatId)) {
                setIsTyping(true);
                if (timeoutId) clearTimeout(timeoutId);
                timeoutId = setTimeout(() => {
                    setIsTyping(false);
                }, 3500);
            }
        };

        const handleStopTypingEvent = (data) => {
            if (String(data?.chat_id) === String(chatId)) {
                setIsTyping(false);
                if (timeoutId) clearTimeout(timeoutId);
            }
        };

        socket.on("typing", handleTypingEvent);
        socket.on("stopTyping", handleStopTypingEvent);

        return () => {
            socket.off("typing", handleTypingEvent);
            socket.off("stopTyping", handleStopTypingEvent);
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [chatId]);

    if (isTyping) {
        return <span className="chat-typing-green">typing...</span>;
    }

    if (!message) return <span>No messages yet</span>;

    const preview = getMessagePreviewData(message, currentUser);

    return (
        <span className="chat-preview-content">
            {preview.showTick && <MessageStatusIcon status={preview.tickStatus} />}
            {preview.mediaType !== "TEXT" && (
                <MessageMediaIcon mediaType={preview.mediaType} callType={preview.callType} />
            )}
            <span className={`chat-preview-label-text ${preview.isDeleted ? "deleted-text" : ""}`}>
                {preview.text}
            </span>
        </span>
    );
}

export default ChatListItem;
