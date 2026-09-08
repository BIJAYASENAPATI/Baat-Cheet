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
    unreadCount = 0,
    onSelect,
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

    return (
        <div
            ref={menuRef}
            className={`chat-list-item-wrapper ${selected ? "selected" : ""} ${showMenu ? "menu-open" : ""}`}
        >
            <button
                type="button"
                className={`chat-list-item ${selected ? "selected" : ""}`}
                onClick={() => onSelect?.(chat)}
            >
                <div
                    className="chat-list-avatar"
                    onClick={(e) => {
                        if (!isGroup && counterpartPhone) {
                            e.stopPropagation();
                            navigate(`/users/${encodeURIComponent(counterpartPhone)}`);
                        }
                    }}
                    title={!isGroup && counterpartPhone ? "View profile" : ""}
                    style={!isGroup && counterpartPhone ? { cursor: "pointer" } : {}}
                >
                    {avatarUrl ? (
                        <img src={avatarUrl} alt={`${title} avatar`} width="48" height="48" crossOrigin="anonymous" referrerPolicy="no-referrer" />
                    ) : (
                        <span>{isGroup ? "G" : initial}</span>
                    )}
                    {isOnline && (
                        <span className="chat-avatar-online-dot" title="Online" />
                    )}
                </div>

                <div className="chat-list-content">
                    <div className="chat-list-title-row">
                        <h3 className="chat-title-text">{title}</h3>
                        <ChatLastMessageTime chatId={chat?.id} />
                    </div>

                    <div className="chat-list-subrow">
                        <div className="chat-preview-text">
                            <ChatLastMessagePreview chatId={chat?.id} currentUser={currentUser} />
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
import { getMessageLabel } from "../../utils/chatHelpers";
import { getSocket } from "../../socket/socketClient";

function ChatLastMessageTime({ chatId }) {
    const { currentData: message } = useGetLatestMessageQuery(chatId, { skip: !chatId });
    if (!message?.created_at) return null;
    return <span className="chat-list-time">{formatChatTimestamp(message.created_at)}</span>;
}

function ChatLastMessagePreview({ chatId, currentUser }) {
    const [isTyping, setIsTyping] = useState(false);
    const { currentData: message, isLoading } = useGetLatestMessageQuery(chatId, { skip: !chatId });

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

    if (isLoading) return <span>Loading...</span>;
    return <span>{message ? getMessageLabel(message, currentUser) : "No messages yet"}</span>;
}

export default ChatListItem;
