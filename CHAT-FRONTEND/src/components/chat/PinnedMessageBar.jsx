import { useState, useMemo } from "react";
import "./PinnedMessageBar.css";

const PinnedMessageBar = ({
    pinnedMessages = [],
    currentUser,
    chat,
    groupMetadata,
    onJumpToMessage,
    onUnpinMessage,
}) => {
    const [currentIndex, setCurrentIndex] = useState(0);

    const validList = useMemo(() => {
        return Array.isArray(pinnedMessages) ? pinnedMessages.filter(Boolean) : [];
    }, [pinnedMessages]);

    if (!validList || validList.length === 0) {
        return null;
    }

    // Ensure index is within range
    const safeIndex = currentIndex < validList.length ? currentIndex : 0;
    const activeMessage = validList[safeIndex];

    const isDeleted = Boolean(activeMessage?.deleted_for_everyone);

    const senderTitle = useMemo(() => {
        if (!activeMessage || isDeleted) return "Pinned message";
        const currentPhone = currentUser?.phone_number;
        const senderPhone = activeMessage.sender?.phone_number || activeMessage.sender_id;

        if (currentPhone && senderPhone && currentPhone === senderPhone) {
            return "You";
        }

        return (
            activeMessage.sender?.display_name ||
            activeMessage.sender?.phone_number ||
            "Pinned message"
        );
    }, [activeMessage, isDeleted, currentUser?.phone_number]);

    const previewText = useMemo(() => {
        if (!activeMessage) return "";
        if (isDeleted) return "Message was deleted";

        const type = String(activeMessage.type || "").toUpperCase();
        const content = activeMessage.content || activeMessage.text || "";

        if (type === "SYSTEM") {
            return "System notification";
        }

        if (type === "CALL" || (typeof content === "string" && content.startsWith('{"callType"'))) {
            try {
                const data = typeof content === "string" ? JSON.parse(content) : content;
                return data?.callType === "VIDEO" ? "📹 Video call" : "📞 Voice call";
            } catch {
                return "📞 Call";
            }
        }

        if (type === "IMAGE" || (typeof content === "string" && content.match(/\.(jpg|jpeg|png|gif|webp)/i))) {
            return "📷 Photo";
        }

        if (type === "VIDEO" || (typeof content === "string" && content.match(/\.(mp4|webm|mov)/i))) {
            return "🎥 Video";
        }

        if (type === "AUDIO" || (typeof content === "string" && content.match(/\.(mp3|wav|ogg)/i))) {
            return "🎵 Audio";
        }

        if (type === "DOCUMENT" || (typeof content === "string" && content.match(/\.(pdf|doc|docx|txt)/i))) {
            return activeMessage.file_name ? `📄 ${activeMessage.file_name}` : "📄 Document";
        }

        if (type === "LOCATION" || (typeof content === "string" && content.includes('"type":"location"'))) {
            return "📍 Location";
        }

        if (type === "POLL" || (typeof content === "string" && content.includes('"type":"poll"'))) {
            return "📊 Poll";
        }

        return typeof content === "string" ? content : "Pinned message";
    }, [activeMessage, isDeleted]);

    const canUnpin = Boolean(
        activeMessage?.pinned_by === currentUser?.phone_number ||
        activeMessage?.sender_id === currentUser?.phone_number ||
        currentUser?.system_role === "SYSTEM_ADMIN" ||
        (chat?.chat_type === "GROUP" && groupMetadata?.isAdmin) ||
        chat?.chat_type === "DIRECT"
    );

    const handleClick = () => {
        if (isDeleted) return;
        if (onJumpToMessage && activeMessage?.id) {
            onJumpToMessage(activeMessage.id);
        }
        // If multiple pinned messages exist, advance to next pin on consecutive clicks
        if (validList.length > 1) {
            setCurrentIndex((prev) => (prev + 1) % validList.length);
        }
    };

    const handleUnpin = (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (onUnpinMessage && activeMessage?.id) {
            onUnpinMessage(activeMessage.id);
        }
    };

    return (
        <div
            className="pinned-message-bar"
            role="region"
            aria-label="Pinned message bar"
        >
            {/* Left Accent Indicator */}
            <div className="pinned-accent-indicator" />

            {/* Pin Icon */}
            <div className="pinned-icon-container" aria-hidden="true">
                <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="currentColor"
                    className="pinned-svg-icon"
                >
                    <path d="M16 9V4l1 0c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1l1 0v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" />
                </svg>
            </div>

            {/* Clickable Content Button */}
            <button
                type="button"
                className="pinned-content-button"
                onClick={handleClick}
                aria-label={`Jump to pinned message: ${senderTitle} - ${previewText}`}
                title={isDeleted ? "Message was deleted" : "Click to view pinned message"}
            >
                <div className="pinned-title-row">
                    <span className="pinned-title-text">{senderTitle}</span>
                    {validList.length > 1 && (
                        <span className="pinned-count-badge">
                            {safeIndex + 1} of {validList.length}
                        </span>
                    )}
                </div>
                <span className={`pinned-preview-text ${isDeleted ? "deleted-text" : ""}`}>
                    {previewText}
                </span>
            </button>

            {/* Unpin Button */}
            {canUnpin && (
                <button
                    type="button"
                    className="pinned-action-btn"
                    onClick={handleUnpin}
                    aria-label="Unpin message"
                    title="Unpin message"
                >
                    <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                </button>
            )}
        </div>
    );
};

export default PinnedMessageBar;
