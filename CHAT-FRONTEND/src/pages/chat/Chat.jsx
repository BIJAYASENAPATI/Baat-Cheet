import {
    useMemo,
    useState,
    useEffect,
    useRef,
} from "react";
import "./Chat.css";

import {
    useNavigate,
    useSearchParams,
    useParams,
} from "react-router-dom";

import {
    useGetChatsQuery,
    usePinChatMutation,
    useUnpinChatMutation,
    useFavouriteChatMutation,
    useUnfavouriteChatMutation,
    useMuteChatMutation,
    useUnmuteChatMutation,
    useArchiveChatMutation,
    useClearChatMutation,
    useDeleteChatMutation,
    useMarkChatAsReadMutation,
    useMarkChatAsUnreadMutation,
} from "../../api/chatApi";

import {
    useGetBlockedUsersQuery,
    useBlockUserMutation,
    useUnblockUserMutation,
} from "../../api/blockApi";

import useAuth from "../../hooks/useAuth";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

import {
    getChatDisplayData,
    getCurrentParticipantSettings,
    getOtherParticipant,
} from "../../utils/chatHelpers";

import ChatListItem from "../../components/chat/ChatListItem";
import ChatWindow from "../../components/chat/ChatWindow";
import CreateGroupModal from "../../components/chat/CreateGroupModal";
import ConfirmationModal from "../../components/common/ConfirmationModal";
import MuteModal from "../../components/chat/MuteModal";

function Chat() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user: currentUser } = useAuth();

    const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
    const [filter, setFilter] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("ALL"); // "ALL" | "UNREAD" | "FAVOURITES" | "GROUPS"

    const [selectedChatIds, setSelectedChatIds] = useState(() => new Set());
    const isSelectionMode = selectedChatIds.size > 0;
    const [showSelectionMoreMenu, setShowSelectionMoreMenu] = useState(false);
    const selectionMoreMenuRef = useRef(null);

    const [muteModalConfig, setMuteModalConfig] = useState({
        isOpen: false,
        chats: [],
        isLoading: false,
    });

    const [confirmModalConfig, setConfirmModalConfig] = useState({
        isOpen: false,
        title: "",
        message: "",
        confirmLabel: "Confirm",
        onConfirm: null,
        isLoading: false,
    });

    const [viewArchived, setViewArchived] = useState(false);

    const {
        currentData: activeChatsData,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetChatsQuery();

    const { currentData: archivedChatsData } = useGetChatsQuery({ archived: true });

    const [pinChat] = usePinChatMutation();
    const [unpinChat] = useUnpinChatMutation();
    const [favouriteChat] = useFavouriteChatMutation();
    const [unfavouriteChat] = useUnfavouriteChatMutation();
    const [muteChat] = useMuteChatMutation();
    const [unmuteChat] = useUnmuteChatMutation();
    const [archiveChat] = useArchiveChatMutation();
    const [clearChat] = useClearChatMutation();
    const [deleteChat] = useDeleteChatMutation();
    const [markChatAsRead] = useMarkChatAsReadMutation();
    const [markChatAsUnread] = useMarkChatAsUnreadMutation();
    const [blockUser] = useBlockUserMutation();
    const [unblockUser] = useUnblockUserMutation();


    const { data: blockedUsersData } = useGetBlockedUsersQuery();
    const blockedUsersList = Array.isArray(blockedUsersData) ? blockedUsersData : [];

    const activeChats = Array.isArray(activeChatsData) ? activeChatsData : [];
    const archivedChats = Array.isArray(archivedChatsData) ? archivedChatsData : [];

    const chats = viewArchived ? archivedChats : activeChats;

    const { chatId: routeChatId } = useParams();
    const selectedChatId = routeChatId || searchParams.get("id");
    const parsedChatId = Number(selectedChatId);
    const hasValidChatId = Number.isInteger(parsedChatId) && parsedChatId > 0;

    useEffect(() => {
        const handleRemoved = (event) => {
            const removedChatId = Number(event.detail?.chatId);
            if (removedChatId && removedChatId === Number(selectedChatId)) {
                navigate("/chats", { replace: true });
            }
        };

        window.addEventListener("chat:removed-from-group", handleRemoved);
        return () => {
            window.removeEventListener("chat:removed-from-group", handleRemoved);
        };
    }, [selectedChatId, navigate]);

    const normalizedFilter = filter.trim().toLowerCase();

    const filteredChats = useMemo(() => {
        let list = chats;

        // Apply category filter
        if (categoryFilter === "UNREAD") {
            list = list.filter((chat) => {
                const pSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
                const count = chat.unread_count || chat.unreadCount || 0;
                return count > 0 || pSettings?.isUnread;
            });
        } else if (categoryFilter === "FAVOURITES") {
            list = list.filter((chat) => {
                const pSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
                return Boolean(pSettings?.isFavourite || chat.is_favourite);
            });
        } else if (categoryFilter === "GROUPS") {
            list = list.filter((chat) => chat.chat_type === "GROUP" || chat.is_group);
        }

        // Apply search filter
        if (normalizedFilter) {
            list = list.filter((chat) => {
                const data = getChatDisplayData(chat, currentUser);
                return [data.title, data.phoneNumber]
                    .filter(Boolean)
                    .some((value) =>
                        String(value).toLowerCase().includes(normalizedFilter)
                    );
            });
        }

        return [...list].sort((a, b) => {
            const aSettings = getCurrentParticipantSettings(a, currentUser?.phone_number);
            const bSettings = getCurrentParticipantSettings(b, currentUser?.phone_number);
            const aPinned = aSettings?.isPinned ? 1 : 0;
            const bPinned = bSettings?.isPinned ? 1 : 0;
            if (bPinned !== aPinned) {
                return bPinned - aPinned;
            }

            const getChatTime = (chat) => {
                const ts =
                    chat.last_message_at ||
                    chat.last_message?.created_at ||
                    chat.lastMessage?.created_at ||
                    chat.updated_at ||
                    chat.updatedAt ||
                    chat.created_at ||
                    chat.createdAt ||
                    0;
                const time = new Date(ts).getTime();
                return Number.isFinite(time) ? time : 0;
            };

            return getChatTime(b) - getChatTime(a);
        });
    }, [chats, currentUser, categoryFilter, normalizedFilter]);

    const handleSelectChat = (chat) => {
        if (!chat?.id) return;
        navigate(`/chat/${encodeURIComponent(chat.id)}`);
    };

    const startChatSelection = (chat) => {
        if (!chat?.id) return;
        setSelectedChatIds(new Set([Number(chat.id)]));
    };

    const toggleChatSelection = (chatId) => {
        const numId = Number(chatId);
        setSelectedChatIds((prev) => {
            const next = new Set(prev);
            if (next.has(numId)) {
                next.delete(numId);
            } else {
                next.add(numId);
            }
            return next;
        });
    };

    const clearChatSelection = () => {
        setSelectedChatIds(new Set());
        setShowSelectionMoreMenu(false);
    };

    const handleSelectAllChats = () => {
        const allIds = filteredChats.map((c) => Number(c.id));
        setSelectedChatIds(new Set(allIds));
        setShowSelectionMoreMenu(false);
    };

    const selectedChatsList = useMemo(() => {
        return chats.filter((c) => selectedChatIds.has(Number(c.id)));
    }, [chats, selectedChatIds]);

    const singleSelectedChat = selectedChatsList.length === 1 ? selectedChatsList[0] : null;
    const singleSelectedSettings = singleSelectedChat ? getCurrentParticipantSettings(singleSelectedChat, currentUser?.phone_number) : null;
    const singleIsFavourite = Boolean(singleSelectedSettings?.isFavourite || singleSelectedChat?.is_favourite);
    const singleSelectedIsGroup = Boolean(singleSelectedChat?.chat_type === "GROUP" || singleSelectedChat?.is_group);
    const singleOtherParticipant = (!singleSelectedIsGroup && singleSelectedChat) ? getOtherParticipant(singleSelectedChat, currentUser?.phone_number) : null;
    const singleCounterpartPhone = singleOtherParticipant?.phone_number;
    const singleIsBlocked = Boolean(
        singleCounterpartPhone &&
        blockedUsersList?.some(
            (b) => String(b.blocked) === String(singleCounterpartPhone) || String(b.id) === String(singleCounterpartPhone)
        )
    );

    const allSelectedPinned = selectedChatsList.length > 0 && selectedChatsList.every((c) => {
        const s = getCurrentParticipantSettings(c, currentUser?.phone_number);
        return Boolean(s?.isPinned);
    });

    const allSelectedMuted = selectedChatsList.length > 0 && selectedChatsList.every((c) => {
        const s = getCurrentParticipantSettings(c, currentUser?.phone_number);
        return Boolean(s?.isMuted);
    });


    useEffect(() => {
        function handleClickOutside(e) {
            if (selectionMoreMenuRef.current && !selectionMoreMenuRef.current.contains(e.target)) {
                setShowSelectionMoreMenu(false);
            }
        }
        if (showSelectionMoreMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showSelectionMoreMenu]);

    const handleBatchPin = () => {
        const shouldPin = !allSelectedPinned;
        const targets = [...selectedChatsList];
        clearChatSelection();
        Promise.allSettled(
            targets.map((chat) =>
                shouldPin
                    ? pinChat({ chatId: chat.id, duration: "24h" }).unwrap()
                    : unpinChat(chat.id).unwrap()
            )
        ).catch((err) => console.error("Batch pin error:", err));
    };

    const handleBatchMute = () => {
        if (allSelectedMuted) {
            const targets = [...selectedChatsList];
            clearChatSelection();
            Promise.allSettled(
                targets.map((chat) => unmuteChat(chat.id).unwrap())
            ).catch((err) => console.error("Batch unmute error:", err));
        } else {
            setMuteModalConfig({
                isOpen: true,
                chats: [...selectedChatsList],
                isLoading: false,
            });
        }
    };

    const handleConfirmMute = (duration) => {
        const targets = [...(muteModalConfig.chats || [])];
        setMuteModalConfig({
            isOpen: false,
            chats: [],
            isLoading: false,
        });
        clearChatSelection();
        Promise.allSettled(
            targets.map((c) => muteChat({ chatId: c.id, duration }).unwrap())
        ).catch((err) => console.error("Mute error:", err));
    };

    const handleBatchArchive = () => {
        const targets = [...selectedChatsList];
        clearChatSelection();
        Promise.allSettled(
            targets.map((chat) => {
                const pSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
                const isArchived = Boolean(chat?.is_archived || pSettings?.isArchived);
                return archiveChat({ chatId: chat.id, archived: !isArchived }).unwrap();
            })
        ).catch((err) => console.error("Batch archive error:", err));
    };

    const handleBatchDelete = () => {
        if (selectedChatsList.length === 0) return;
        const targets = [...selectedChatsList];
        setConfirmModalConfig({
            isOpen: true,
            title: selectedChatIds.size === 1 ? "Delete conversation?" : `Delete ${selectedChatIds.size} conversations?`,
            message: selectedChatIds.size === 1
                ? "This will remove the chat from your conversation list. Are you sure?"
                : `This will remove ${selectedChatIds.size} selected chats from your conversation list. Are you sure?`,
            confirmLabel: "Delete",
            onConfirm: async () => {
                setConfirmModalConfig({
                    isOpen: false,
                    title: "",
                    message: "",
                    confirmLabel: "Confirm",
                    onConfirm: null,
                    isLoading: false,
                });
                clearChatSelection();
                try {
                    await Promise.allSettled(targets.map((chat) => deleteChat(chat.id).unwrap()));
                    if (targets.some((c) => String(c.id) === String(selectedChatId))) {
                        navigate("/chats", { replace: true });
                    }
                } catch (err) {
                    console.error("Batch delete error:", err);
                }
            },
            isLoading: false,
        });
    };

    const handleBatchMarkRead = () => {
        const targets = [...selectedChatsList];
        setShowSelectionMoreMenu(false);
        clearChatSelection();
        Promise.allSettled(
            targets.map((chat) => markChatAsRead({ chatId: chat.id }).unwrap())
        ).catch((err) => console.error("Batch mark read error:", err));
    };

    const handleBatchMarkUnread = () => {
        const targets = [...selectedChatsList];
        setShowSelectionMoreMenu(false);
        clearChatSelection();
        Promise.allSettled(
            targets.map((chat) => markChatAsUnread({ chatId: chat.id }).unwrap())
        ).catch((err) => console.error("Batch mark unread error:", err));
    };

    const handlePinChat = (chat) => {
        if (!chat?.id) return;
        pinChat({ chatId: chat.id, duration: "24h" }).unwrap().catch((err) => console.error("Pin error:", err));
    };

    const handleUnpinChat = (chat) => {
        if (!chat?.id) return;
        unpinChat(chat.id).unwrap().catch((err) => console.error("Unpin error:", err));
    };

    const handleFavouriteChat = (chat) => {
        if (!chat?.id) return;
        favouriteChat(chat.id).unwrap().catch(() => pinChat({ chatId: chat.id, duration: "30d" }).unwrap().catch(() => {}));
    };

    const handleUnfavouriteChat = (chat) => {
        if (!chat?.id) return;
        unfavouriteChat(chat.id).unwrap().catch(() => unpinChat(chat.id).unwrap().catch(() => {}));
    };

    const handleMuteChat = (chat) => {
        if (!chat?.id) return;
        setMuteModalConfig({
            isOpen: true,
            chats: [chat],
            isLoading: false,
        });
    };

    const handleUnmuteChat = (chat) => {
        if (!chat?.id) return;
        unmuteChat(chat.id).unwrap().catch((err) => console.error("Unmute error:", err));
    };

    const handleArchiveChat = (chat) => {
        if (!chat?.id) return;
        const participantSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
        const isCurrentlyArchived = Boolean(chat?.is_archived || participantSettings?.isArchived);
        archiveChat({ chatId: chat.id, archived: !isCurrentlyArchived }).unwrap().catch((err) => console.error("Archive error:", err));
    };

    const handleMarkAsRead = (chat) => {
        if (!chat?.id) return;
        markChatAsRead({ chatId: chat.id }).unwrap().catch((err) => console.error("Mark read error:", err));
    };

    const handleMarkAsUnread = (chat) => {
        if (!chat?.id) return;
        markChatAsUnread({ chatId: chat.id }).unwrap().catch((err) => console.error("Mark unread error:", err));
    };

    const handleClearChat = (chat) => {
        if (!chat?.id) return;
        setConfirmModalConfig({
            isOpen: true,
            title: "Clear this chat?",
            message: "Are you sure you want to clear all messages in this conversation? This action cannot be undone.",
            confirmLabel: "Clear chat",
            onConfirm: async () => {
                setConfirmModalConfig((prev) => ({ ...prev, isLoading: true }));
                try {
                    await clearChat(chat.id).unwrap();
                } catch (err) {
                    console.error("Unable to clear chat:", err);
                } finally {
                    setConfirmModalConfig({
                        isOpen: false,
                        title: "",
                        message: "",
                        confirmLabel: "Confirm",
                        onConfirm: null,
                        isLoading: false,
                    });
                }
            },
            isLoading: false,
        });
    };

    const handleDeleteChat = (chat) => {
        if (!chat?.id) return;
        setConfirmModalConfig({
            isOpen: true,
            title: "Delete chat?",
            message: "Deleting this chat will remove its message history from your chat list for you. It will not delete the chat for the other person.",
            confirmLabel: "Delete chat",
            onConfirm: async () => {
                setConfirmModalConfig((prev) => ({ ...prev, isLoading: true }));
                try {
                    await deleteChat(chat.id).unwrap();
                    if (String(chat.id) === String(selectedChatId)) {
                        navigate("/chats", { replace: true });
                    }
                } catch (err) {
                    console.error("Unable to delete chat:", err);
                } finally {
                    setConfirmModalConfig({
                        isOpen: false,
                        title: "",
                        message: "",
                        confirmLabel: "Confirm",
                        onConfirm: null,
                        isLoading: false,
                    });
                }
            },
            isLoading: false,
        });
    };

    const handleBlockUser = async (phone) => {
        if (!phone) return;
        try {
            await blockUser(phone).unwrap();
        } catch (err) {
            console.error("Unable to block user:", err);
        }
    };

    const handleUnblockUser = async (phone) => {
        if (!phone) return;
        try {
            await unblockUser(phone).unwrap();
        } catch (err) {
            console.error("Unable to unblock user:", err);
        }
    };

    const errorMessage = getApiErrorMessage(error, "Unable to load conversations.");

    return (
        <section className={`chat-page ${hasValidChatId ? "has-selected-chat" : ""}`}>
            <aside className="chat-list-panel">
                <div className="chat-list-header">
                    {isSelectionMode ? (
                        <div className="chat-list-selection-header">
                            <div className="chat-list-selection-left">
                                <button
                                    type="button"
                                    className="chat-selection-btn back-btn"
                                    title="Cancel selection"
                                    onClick={clearChatSelection}
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="19" y1="12" x2="5" y2="12" />
                                        <polyline points="12 19 5 12 12 5" />
                                    </svg>
                                </button>
                                <span className="chat-selection-count-text">
                                    {selectedChatIds.size}
                                </span>
                            </div>

                            <div className="chat-list-selection-actions">
                                {/* Pin / Unpin */}
                                <button
                                    type="button"
                                    className="chat-selection-btn"
                                    title={allSelectedPinned ? "Unpin" : "Pin"}
                                    onClick={handleBatchPin}
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                                    </svg>
                                </button>

                                {/* Mute / Unmute */}
                                <button
                                    type="button"
                                    className="chat-selection-btn"
                                    title={allSelectedMuted ? "Unmute" : "Mute"}
                                    onClick={handleBatchMute}
                                >
                                    {allSelectedMuted ? (
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                            <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
                                        </svg>
                                    ) : (
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                            <path d="M20 18.69L7.84 6.14 5.27 3.49 4 4.76l2.8 2.8v3.44l-2 2v1h11.46l2.97 2.97 1.27-1.27-2.5-2.21zM12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-7.31V11c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68c-.78.18-1.5.5-2.14.93L18 14.69z" />
                                        </svg>
                                    )}
                                </button>

                                {/* Archive / Unarchive */}
                                <button
                                    type="button"
                                    className="chat-selection-btn"
                                    title={viewArchived ? "Unarchive" : "Archive"}
                                    onClick={handleBatchArchive}
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z" />
                                    </svg>
                                </button>

                                {/* Delete */}
                                <button
                                    type="button"
                                    className="chat-selection-btn"
                                    title="Delete"
                                    onClick={handleBatchDelete}
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                                    </svg>
                                </button>

                                {/* 3-dots More Menu */}
                                <div className="chat-selection-more-wrapper" ref={selectionMoreMenuRef}>
                                    <button
                                        type="button"
                                        className="chat-selection-btn"
                                        title="More options"
                                        onClick={() => setShowSelectionMoreMenu((prev) => !prev)}
                                    >
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                            <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                                        </svg>
                                    </button>

                                    {showSelectionMoreMenu && (
                                        <div className="chat-selection-dropdown-menu">
                                            {selectedChatIds.size === 1 && singleSelectedChat && !singleSelectedIsGroup && singleCounterpartPhone && (
                                                <button
                                                    type="button"
                                                    className="chat-dropdown-item"
                                                    onClick={() => {
                                                        setShowSelectionMoreMenu(false);
                                                        clearChatSelection();
                                                        navigate(`/users/${encodeURIComponent(singleCounterpartPhone)}`);
                                                    }}
                                                >
                                                    <span className="dropdown-icon">👤</span>
                                                    <span>View profile</span>
                                                </button>
                                            )}

                                            {selectedChatIds.size === 1 && singleSelectedChat && (
                                                <button
                                                    type="button"
                                                    className="chat-dropdown-item"
                                                    onClick={() => {
                                                        setShowSelectionMoreMenu(false);
                                                        if (singleIsFavourite) {
                                                            handleUnfavouriteChat(singleSelectedChat);
                                                        } else {
                                                            handleFavouriteChat(singleSelectedChat);
                                                        }
                                                        clearChatSelection();
                                                    }}
                                                >
                                                    <span className="dropdown-icon">{singleIsFavourite ? "⭐" : "☆"}</span>
                                                    <span>{singleIsFavourite ? "Remove from favourites" : "Add to favourites"}</span>
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                className="chat-dropdown-item"
                                                onClick={handleBatchMarkRead}
                                            >
                                                <span className="dropdown-icon">✉️</span>
                                                <span>Mark as read</span>
                                            </button>

                                            <button
                                                type="button"
                                                className="chat-dropdown-item"
                                                onClick={handleBatchMarkUnread}
                                            >
                                                <span className="dropdown-icon">📩</span>
                                                <span>Mark as unread</span>
                                            </button>

                                            {selectedChatIds.size === 1 && singleSelectedChat && (
                                                <button
                                                    type="button"
                                                    className="chat-dropdown-item danger"
                                                    onClick={() => {
                                                        setShowSelectionMoreMenu(false);
                                                        handleClearChat(singleSelectedChat);
                                                        clearChatSelection();
                                                    }}
                                                >
                                                    <span className="dropdown-icon">⛔</span>
                                                    <span>Clear chat</span>
                                                </button>
                                            )}

                                            {selectedChatIds.size === 1 && singleSelectedChat && !singleSelectedIsGroup && singleCounterpartPhone && (
                                                <button
                                                    type="button"
                                                    className="chat-dropdown-item danger"
                                                    onClick={() => {
                                                        setShowSelectionMoreMenu(false);
                                                        if (singleIsBlocked) {
                                                            handleUnblockUser(singleCounterpartPhone);
                                                        } else {
                                                            handleBlockUser(singleCounterpartPhone);
                                                        }
                                                        clearChatSelection();
                                                    }}
                                                >
                                                    <span className="dropdown-icon">🚫</span>
                                                    <span>{singleIsBlocked ? "Unblock" : "Block"}</span>
                                                </button>
                                            )}

                                            <div className="chat-dropdown-divider" />

                                            <button
                                                type="button"
                                                className="chat-dropdown-item"
                                                onClick={handleSelectAllChats}
                                            >
                                                <span className="dropdown-icon">☑️</span>
                                                <span>Select all</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : viewArchived ? (
                        <div className="chat-list-header-row">
                            <button
                                type="button"
                                className="archived-back-button"
                                onClick={() => setViewArchived(false)}
                            >
                                ← Archived
                            </button>
                        </div>
                    ) : (
                        <div className="chat-list-header-row">
                            <h1>Chats</h1>
                            <button
                                type="button"
                                className="create-group-button"
                                onClick={() => setIsCreateGroupOpen(true)}
                            >
                                + Group
                            </button>
                        </div>
                    )}

                    {!isSelectionMode && (
                        <>
                            <input
                                id="chat-conversations-search-input"
                                name="searchConversations"
                                type="search"
                                value={filter}
                                onChange={(event) => setFilter(event.target.value)}
                                placeholder={viewArchived ? "Search archived chats" : "Search conversations"}
                                aria-label="Search conversations"
                                autoComplete="off"
                            />

                            {/* Filter Pills Bar: All | Unread | Favourites | Groups | + */}
                            {!viewArchived && (
                                <div className="chat-category-pills-bar">
                                    <button
                                        type="button"
                                        className={`chat-category-pill ${categoryFilter === "ALL" ? "active" : ""}`}
                                        onClick={() => setCategoryFilter("ALL")}
                                    >
                                        All
                                    </button>
                                    <button
                                        type="button"
                                        className={`chat-category-pill ${categoryFilter === "UNREAD" ? "active" : ""}`}
                                        onClick={() => setCategoryFilter("UNREAD")}
                                    >
                                        Unread
                                    </button>
                                    <button
                                        type="button"
                                        className={`chat-category-pill ${categoryFilter === "FAVOURITES" ? "active" : ""}`}
                                        onClick={() => setCategoryFilter("FAVOURITES")}
                                    >
                                        Favourites
                                    </button>
                                    <button
                                        type="button"
                                        className={`chat-category-pill ${categoryFilter === "GROUPS" ? "active" : ""}`}
                                        onClick={() => setCategoryFilter("GROUPS")}
                                    >
                                        Groups
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {!viewArchived && !isSelectionMode && archivedChats.length > 0 && (
                    <button
                        type="button"
                        className="archived-banner-button"
                        onClick={() => setViewArchived(true)}
                    >
                        <div className="archived-banner-left">
                            <span className="archived-banner-icon">📥</span>
                            <span className="archived-banner-title">Archived</span>
                        </div>
                        <span className="archived-banner-count">{archivedChats.length}</span>
                    </button>
                )}

                {isLoading && (
                    <div className="chat-list-state">
                        Loading conversations...
                    </div>
                )}

                {!isLoading && isError && (
                    <div className="chat-list-state" role="alert">
                        <p>{errorMessage}</p>
                        <button type="button" onClick={() => refetch()}>
                            Try Again
                        </button>
                    </div>
                )}

                {!isLoading && !isError && !viewArchived && chats.length === 0 && (
                    <div className="chat-list-state">
                        <h2>No conversations yet</h2>
                        <p>Start a conversation with one of your friends.</p>
                    </div>
                )}

                {!isLoading && !isError && viewArchived && chats.length === 0 && (
                    <div className="chat-list-state">
                        <h2>No archived chats</h2>
                        <p>Conversations you archive will be listed here.</p>
                    </div>
                )}

                {!isLoading && !isError && chats.length > 0 && filteredChats.length === 0 && (
                    <div className="chat-list-state">
                        No matching conversations
                    </div>
                )}

                {!isLoading && !isError && filteredChats.length > 0 && (
                    <div className="chat-list">
                        {filteredChats.map((chat) => (
                            <ChatListItem
                                key={chat.id}
                                chat={chat}
                                currentUser={currentUser}
                                selected={String(chat.id) === String(selectedChatId)}
                                isChatSelected={selectedChatIds.has(Number(chat.id))}
                                isSelectionMode={isSelectionMode}
                                unreadCount={chat.unread_count || chat.unreadCount || 0}
                                onSelect={handleSelectChat}
                                onStartSelection={startChatSelection}
                                onToggleSelect={toggleChatSelection}
                                onPin={handlePinChat}
                                onUnpin={handleUnpinChat}
                                onFavourite={handleFavouriteChat}
                                onUnfavourite={handleUnfavouriteChat}
                                onMute={handleMuteChat}

                                onUnmute={handleUnmuteChat}
                                onArchive={handleArchiveChat}
                                onMarkAsRead={handleMarkAsRead}
                                onMarkAsUnread={handleMarkAsUnread}
                                onClear={handleClearChat}
                                onDelete={handleDeleteChat}
                                onBlock={handleBlockUser}
                                onUnblock={handleUnblockUser}
                                blockedUsersList={blockedUsersList}
                            />
                        ))}
                    </div>
                )}

                {isFetching && !isLoading && (
                    <p className="chat-list-updating">
                        Updating chats...
                    </p>
                )}
            </aside>

            <main className="chat-content-panel">
                {hasValidChatId ? (
                    <ChatWindow
                        chatId={parsedChatId}
                        onBack={() => navigate("/chats")}
                    />
                ) : (
                    <div className="chat-placeholder">
                        <div className="chat-placeholder-icon">💬</div>
                        <h2>Select a conversation</h2>
                        <p>
                            Choose a chat from the sidebar to start messaging, share files, and connect with your friends.
                        </p>
                    </div>
                )}
            </main>

            <CreateGroupModal
                open={isCreateGroupOpen}
                onClose={() => setIsCreateGroupOpen(false)}
            />

            <ConfirmationModal
                isOpen={confirmModalConfig.isOpen}
                title={confirmModalConfig.title}
                message={confirmModalConfig.message}
                confirmLabel={confirmModalConfig.confirmLabel}
                cancelLabel="Cancel"
                isDanger={true}
                isLoading={confirmModalConfig.isLoading}
                onConfirm={confirmModalConfig.onConfirm}
                onCancel={() =>
                    setConfirmModalConfig((prev) => ({
                        ...prev,
                        isOpen: false,
                    }))
                }
            />

            <MuteModal
                isOpen={muteModalConfig.isOpen}
                title={
                    muteModalConfig.chats.length > 1
                        ? `Mute ${muteModalConfig.chats.length} chats?`
                        : "Mute notifications?"
                }
                isLoading={muteModalConfig.isLoading}
                onConfirm={handleConfirmMute}
                onCancel={() =>
                    setMuteModalConfig({
                        isOpen: false,
                        chats: [],
                        isLoading: false,
                    })
                }
            />
        </section>
    );
}

export default Chat;
