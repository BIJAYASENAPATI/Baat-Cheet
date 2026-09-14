import { useState, useMemo } from "react";
import { useGetChatsQuery } from "../../api/chatApi";
import { useSendMessageMutation } from "../../api/messageApi";
import { useAuth } from "../../hooks/useAuth";
import { getChatDisplayData, getGroupInitial, getMessageLabel } from "../../utils/chatHelpers";

function ForwardMessageModal({ open, onClose, message, messages, onSuccess }) {
    const { user: currentUser } = useAuth();
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedChatIds, setSelectedChatIds] = useState([]);
    const [isSending, setIsSending] = useState(false);

    const msgsToForward = useMemo(() => {
        if (Array.isArray(messages) && messages.length > 0) return messages;
        if (message) return [message];
        return [];
    }, [messages, message]);

    const { data: chats = [], isLoading: isLoadingChats } = useGetChatsQuery(
        { archived: false },
        { skip: !open }
    );

    const [sendMessage] = useSendMessageMutation();

    const filteredChats = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        if (!query) return chats;
        return chats.filter((c) => {
            const display = getChatDisplayData(c, currentUser?.phone_number);
            const title = display?.title?.toLowerCase() || "";
            return title.includes(query);
        });
    }, [chats, searchTerm, currentUser]);

    const toggleSelectChat = (chatId) => {
        setSelectedChatIds((prev) =>
            prev.includes(chatId)
                ? prev.filter((id) => id !== chatId)
                : [...prev, chatId]
        );
    };

    const handleClose = () => {
        if (isSending) return;
        setSearchTerm("");
        setSelectedChatIds([]);
        onClose?.();
    };

    const handleForward = async () => {
        if (msgsToForward.length === 0 || selectedChatIds.length === 0) return;
        setIsSending(true);

        try {
            for (const msg of msgsToForward) {
                const textContent = msg.content || msg.text || "";
                const msgType = msg.type || "TEXT";

                await Promise.all(
                    selectedChatIds.map((targetChatId) =>
                        sendMessage({
                            chatId: targetChatId,
                            type: msgType,
                            content: textContent,
                        }).unwrap()
                    )
                );
            }

            const successText =
                msgsToForward.length === 1
                    ? selectedChatIds.length === 1
                        ? "Message forwarded"
                        : `Message forwarded to ${selectedChatIds.length} chats`
                    : `${msgsToForward.length} messages forwarded to ${selectedChatIds.length} ${
                          selectedChatIds.length === 1 ? "chat" : "chats"
                      }`;
            onSuccess?.(successText);
            handleClose();
        } catch (error) {
            console.error("Forward error:", error);
            onSuccess?.("Failed to forward message");
        } finally {
            setIsSending(false);
        }
    };

    if (!open) return null;

    return (
        <div className="whatsapp-pin-modal-backdrop" onMouseDown={handleClose}>
            <div
                className="whatsapp-forward-modal"
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div className="wa-forward-header">
                    <h3>Forward {msgsToForward.length > 1 ? `${msgsToForward.length} messages` : "message"} to...</h3>
                    <button type="button" className="wa-forward-close-btn" onClick={handleClose}>
                        ✕
                    </button>
                </div>

                <div className="wa-forward-search-box">
                    <input
                        id="forward-search-input"
                        name="forwardSearch"
                        type="search"
                        placeholder="Search name or chat"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        disabled={isSending}
                        autoComplete="off"
                    />
                </div>

                {msgsToForward.length > 0 && (
                    <div className="wa-forward-preview">
                        <span className="wa-forward-preview-label">Forwarding:</span>
                        <span className="wa-forward-preview-text">
                            {msgsToForward.length === 1
                                ? getMessageLabel(msgsToForward[0], currentUser)
                                : `${msgsToForward.length} selected messages`}
                        </span>
                    </div>
                )}

                <div className="wa-forward-chat-list">
                    {isLoadingChats && <p className="wa-forward-loading">Loading chats...</p>}
                    {!isLoadingChats && filteredChats.length === 0 && (
                        <p className="wa-forward-empty">No chats found.</p>
                    )}
                    {filteredChats.map((chat) => {
                        const display = getChatDisplayData(chat, currentUser?.phone_number);
                        const isSelected = selectedChatIds.includes(chat.id);
                        return (
                            <div
                                key={chat.id}
                                className={`wa-forward-chat-item ${isSelected ? "selected" : ""}`}
                                onClick={() => toggleSelectChat(chat.id)}
                            >
                                <div className="wa-forward-avatar">
                                    {display.avatar ? (
                                        <img src={display.avatar} alt={display.title} />
                                    ) : (
                                        <span>
                                            {display.isGroup
                                                ? getGroupInitial(display.title)
                                                : display.title.charAt(0).toUpperCase()}
                                        </span>
                                    )}
                                </div>
                                <div className="wa-forward-chat-info">
                                    <strong>{display.title}</strong>
                                    <span>{display.subtitle || (chat.chat_type === "GROUP" ? "Group chat" : "Direct chat")}</span>
                                </div>
                                <div className={`wa-forward-checkbox ${isSelected ? "checked" : ""}`}>
                                    {isSelected && "✓"}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {selectedChatIds.length > 0 && (
                    <div className="wa-forward-footer">
                        <span className="wa-forward-count">
                            {selectedChatIds.length} {selectedChatIds.length === 1 ? "chat" : "chats"} selected
                        </span>
                        <button
                            type="button"
                            className="wa-forward-send-btn"
                            onClick={handleForward}
                            disabled={isSending}
                        >
                            {isSending ? "Sending..." : "Send ➔"}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default ForwardMessageModal;
