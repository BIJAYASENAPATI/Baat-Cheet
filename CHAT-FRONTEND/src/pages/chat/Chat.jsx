import {
    useMemo,
    useState,
    useEffect,
} from "react";
import "./Chat.css";

import {
    useNavigate,
    useSearchParams,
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
} from "../../utils/chatHelpers";

import ChatListItem from "../../components/chat/ChatListItem";
import ChatWindow from "../../components/chat/ChatWindow";
import CreateGroupModal from "../../components/chat/CreateGroupModal";
import ConfirmationModal from "../../components/common/ConfirmationModal";

function Chat() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user: currentUser } = useAuth();

    const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
    const [filter, setFilter] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("ALL"); // "ALL" | "UNREAD" | "FAVOURITES" | "GROUPS"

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

    const selectedChatId = searchParams.get("id");
    const parsedChatId = Number(selectedChatId);
    const hasValidChatId = Number.isInteger(parsedChatId) && parsedChatId > 0;

    useEffect(() => {
        const handleRemoved = (event) => {
            const removedChatId = Number(event.detail?.chatId);
            if (removedChatId && removedChatId === Number(selectedChatId)) {
                navigate("/chat", { replace: true });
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
        navigate(`/chat?id=${encodeURIComponent(chat.id)}`);
    };

    const handlePinChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await pinChat({ chatId: chat.id, duration: "24h" }).unwrap();
        } catch (err) {
            console.error("Unable to pin chat:", err);
        }
    };

    const handleUnpinChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await unpinChat(chat.id).unwrap();
        } catch (err) {
            console.error("Unable to unpin chat:", err);
        }
    };

    const handleFavouriteChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await favouriteChat(chat.id).unwrap();
        } catch (err) {
            await pinChat({ chatId: chat.id, duration: "30d" }).unwrap();
        }
    };

    const handleUnfavouriteChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await unfavouriteChat(chat.id).unwrap();
        } catch (err) {
            await unpinChat(chat.id).unwrap();
        }
    };


    const handleMuteChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await muteChat({ chatId: chat.id, duration: "8h" }).unwrap();
        } catch (err) {
            console.error("Unable to mute chat:", err);
        }
    };

    const handleUnmuteChat = async (chat) => {
        if (!chat?.id) return;
        try {
            await unmuteChat(chat.id).unwrap();
        } catch (err) {
            console.error("Unable to unmute chat:", err);
        }
    };

    const handleArchiveChat = async (chat) => {
        if (!chat?.id) return;
        const participantSettings = getCurrentParticipantSettings(chat, currentUser?.phone_number);
        const isCurrentlyArchived = Boolean(chat?.is_archived || participantSettings?.isArchived);

        try {
            await archiveChat({
                chatId: chat.id,
                archived: !isCurrentlyArchived,
            }).unwrap();
        } catch (err) {
            console.error("Unable to toggle archive chat:", err);
        }
    };

    const handleMarkAsRead = async (chat) => {
        if (!chat?.id) return;
        try {
            await markChatAsRead({ chatId: chat.id }).unwrap();
        } catch (err) {
            console.error("Unable to mark chat as read:", err);
        }
    };

    const handleMarkAsUnread = async (chat) => {
        if (!chat?.id) return;
        try {
            await markChatAsUnread({ chatId: chat.id }).unwrap();
        } catch (err) {
            console.error("Unable to mark chat as unread:", err);
        }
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
            title: "Delete conversation?",
            message: "This will remove the chat from your conversation list. Are you sure?",
            confirmLabel: "Delete",
            onConfirm: async () => {
                setConfirmModalConfig((prev) => ({ ...prev, isLoading: true }));
                try {
                    await deleteChat(chat.id).unwrap();
                    if (String(chat.id) === String(selectedChatId)) {
                        navigate("/chat");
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
                    {viewArchived ? (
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
                </div>

                {!viewArchived && archivedChats.length > 0 && (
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
                                unreadCount={chat.unread_count || chat.unreadCount || 0}
                                onSelect={handleSelectChat}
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
                        onBack={() => navigate("/chat")}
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
        </section>
    );
}

export default Chat;
