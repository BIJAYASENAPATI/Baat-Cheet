import { useState, useMemo, useRef, useEffect } from "react";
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
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef(null);
    const dropdownBtnRef = useRef(null);

    const validList = useMemo(() => {
        return Array.isArray(pinnedMessages) ? pinnedMessages.filter(Boolean) : [];
    }, [pinnedMessages]);

    // Close dropdown on outside click or Escape
    useEffect(() => {
        if (!isMenuOpen) return;

        const handleClickOutside = (e) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target) &&
                dropdownBtnRef.current &&
                !dropdownBtnRef.current.contains(e.target)
            ) {
                setIsMenuOpen(false);
            }
        };

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isMenuOpen]);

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

    const currentPhone = currentUser?.phone_number || currentUser?.phone || currentUser?.id;
    const isPinner = Boolean(
        activeMessage?.pinned_by &&
        (String(activeMessage.pinned_by) === String(currentPhone) ||
         String(activeMessage.pinned_by) === String(currentUser?.phone_number))
    );

    const canUnpin = Boolean(
        isPinner ||
        currentUser?.system_role === "SYSTEM_ADMIN" ||
        (chat?.chat_type === "GROUP" && groupMetadata?.isAdmin)
    );

    const handleJump = () => {
        if (isDeleted) return;
        if (onJumpToMessage && activeMessage?.id) {
            onJumpToMessage(activeMessage.id);
        }
        setIsMenuOpen(false);
    };

    const handleBarClick = () => {
        if (isDeleted) return;
        handleJump();
        // If multiple pinned messages exist, advance to next pin on consecutive clicks
        if (validList.length > 1) {
            setCurrentIndex((prev) => (prev + 1) % validList.length);
        }
    };

    const handleToggleMenu = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setIsMenuOpen((prev) => !prev);
    };

    const handleUnpinClick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        setIsMenuOpen(false);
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
                onClick={handleBarClick}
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

            {/* Dropdown Options Menu Trigger (Chevron ⌄ Button) */}
            <div className="pinned-actions-wrapper">
                <button
                    ref={dropdownBtnRef}
                    type="button"
                    className={`pinned-chevron-btn ${isMenuOpen ? "active" : ""}`}
                    onClick={handleToggleMenu}
                    aria-label="Pinned message options"
                    aria-expanded={isMenuOpen}
                    title="Pinned message options"
                >
                    <svg
                        viewBox="0 0 24 24"
                        width="18"
                        height="18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <polyline points="6 9 12 15 18 9" />
                    </svg>
                </button>

                {/* Dropdown Menu */}
                {isMenuOpen && (
                    <div
                        ref={menuRef}
                        className="pinned-dropdown-menu"
                        role="menu"
                        aria-label="Pinned message actions"
                    >
                        {canUnpin && (
                            <button
                                type="button"
                                className="pinned-dropdown-item"
                                role="menuitem"
                                onClick={handleUnpinClick}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    width="18"
                                    height="18"
                                    fill="currentColor"
                                    className="pinned-item-icon"
                                >
                                    {/* Unpin icon with slash */}
                                    <path d="M2 5.27L3.28 4L20 20.72L18.73 22L12.8 16.07V22H11.2V14.47L7.2 10.47V9H5.73L2 5.27ZM16 9V4H17V2H7.2L9.2 4H14.4V9L16 10.6V9H16ZM12.8 12.8L8.8 8.8V10.47L12.8 14.47V12.8Z" />
                                </svg>
                                <span>Unpin</span>
                            </button>
                        )}

                        {!isDeleted && (
                            <button
                                type="button"
                                className="pinned-dropdown-item"
                                role="menuitem"
                                onClick={handleJump}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    width="18"
                                    height="18"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="pinned-item-icon"
                                >
                                    <line x1="5" y1="12" x2="19" y2="12" />
                                    <polyline points="12 5 19 12 12 19" />
                                </svg>
                                <span>Go to message</span>
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PinnedMessageBar;
