import { useState, useRef, useEffect } from "react";
import "./MessageBubble.css";
import MessageContent from "./MessageContent";
import ForwardMessageModal from "./ForwardMessageModal";
import MessageInfoModal from "./MessageInfoModal";
import {
    getMessageLabel,
    getMessageSenderName,
    getMessageSenderAvatar,
    isOwnMessage,
    isCallMessage as checkIsCallMessage,
} from "../../utils/chatHelpers";

const EMOJI_OPTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const EMOJI_CATEGORIES = [
    { id: "all", label: "All" },
    { id: "popular", label: "Popular" },
    { id: "smileys", label: "Smileys" },
    { id: "hands", label: "Gestures" },
    { id: "symbols", label: "Symbols & Fire" },
];

const EXTENDED_EMOJIS = [
    // Popular / Smileys
    { emoji: "👍", name: "thumbs up like yes", category: "popular" },
    { emoji: "❤️", name: "red heart love", category: "popular" },
    { emoji: "😂", name: "joy tears of joy laugh", category: "popular" },
    { emoji: "😮", name: "open mouth surprised shock", category: "popular" },
    { emoji: "😢", name: "crying sad tear", category: "popular" },
    { emoji: "🙏", name: "folded hands pray please thanks", category: "popular" },
    { emoji: "🔥", name: "fire lit hot", category: "popular" },
    { emoji: "🎉", name: "party popper celebrate", category: "popular" },
    { emoji: "😍", name: "heart eyes love", category: "popular" },
    { emoji: "👏", name: "clapping hands applause", category: "popular" },
    { emoji: "💯", name: "hundred points 100 perfect", category: "popular" },
    { emoji: "🤣", name: "rofl rolling laughing", category: "smileys" },
    { emoji: "😃", name: "smiley happy smile", category: "smileys" },
    { emoji: "🥰", name: "smiling face with hearts love", category: "smileys" },
    { emoji: "🤩", name: "star struck wow", category: "smileys" },
    { emoji: "😘", name: "kiss blowing kiss", category: "smileys" },
    { emoji: "😜", name: "winking tongue crazy playful", category: "smileys" },
    { emoji: "😎", name: "cool sunglasses", category: "smileys" },
    { emoji: "🥳", name: "party face celebrate hat", category: "smileys" },
    { emoji: "🤯", name: "exploding head mind blown", category: "smileys" },
    { emoji: "😱", name: "screaming fear shock", category: "smileys" },
    { emoji: "😭", name: "sob crying loud", category: "smileys" },
    { emoji: "😮‍💨", name: "sigh relief exhale", category: "smileys" },
    { emoji: "😡", name: "angry rage red", category: "smileys" },
    { emoji: "🤔", name: "thinking ponder", category: "smileys" },
    { emoji: "🤗", name: "hugging hug", category: "smileys" },
    { emoji: "🤡", name: "clown fool", category: "smileys" },
    { emoji: "💩", name: "poop funny", category: "smileys" },
    { emoji: "👻", name: "ghost halloween", category: "smileys" },
    { emoji: "💀", name: "skull dead laughing", category: "smileys" },
    { emoji: "🙈", name: "see no evil monkey", category: "smileys" },

    // Gestures / Hands
    { emoji: "👎", name: "thumbs down dislike no", category: "hands" },
    { emoji: "🙌", name: "raising hands hooray celebrate", category: "hands" },
    { emoji: "🤝", name: "handshake agree deal", category: "hands" },
    { emoji: "✌️", name: "peace victory v", category: "hands" },
    { emoji: "🤞", name: "crossed fingers luck hope", category: "hands" },
    { emoji: "🤟", name: "love-you gesture", category: "hands" },
    { emoji: "🤘", name: "rock on metal", category: "hands" },
    { emoji: "👌", name: "ok hand perfect", category: "hands" },
    { emoji: "🤌", name: "pinched fingers chef Italian", category: "hands" },
    { emoji: "👈", name: "backhand point left", category: "hands" },
    { emoji: "👉", name: "backhand point right", category: "hands" },
    { emoji: "👆", name: "backhand point up", category: "hands" },
    { emoji: "👇", name: "backhand point down", category: "hands" },
    { emoji: "💪", name: "biceps flex muscle strong", category: "hands" },

    // Hearts & Symbols
    { emoji: "❤️‍🔥", name: "heart fire burning love", category: "symbols" },
    { emoji: "💖", name: "sparkling heart", category: "symbols" },
    { emoji: "💙", name: "blue heart", category: "symbols" },
    { emoji: "💚", name: "green heart", category: "symbols" },
    { emoji: "💛", name: "yellow heart", category: "symbols" },
    { emoji: "💜", name: "purple heart", category: "symbols" },
    { emoji: "💔", name: "broken heart", category: "symbols" },
    { emoji: "✨", name: "sparkles shiny magic", category: "symbols" },
    { emoji: "⭐", name: "star", category: "symbols" },
    { emoji: "🌟", name: "glowing star", category: "symbols" },
    { emoji: "🎊", name: "confetti ball", category: "symbols" },
    { emoji: "🎯", name: "bullseye target direct", category: "symbols" },
    { emoji: "🏆", name: "trophy winner award", category: "symbols" },
    { emoji: "🚀", name: "rocket launch fast moon", category: "symbols" },
    { emoji: "💡", name: "light bulb idea", category: "symbols" },
    { emoji: "👀", name: "eyes looking watching", category: "symbols" },
    { emoji: "❌", name: "cross mark x no wrong", category: "symbols" },
    { emoji: "✅", name: "check mark yes green done", category: "symbols" },
    { emoji: "❓", name: "question mark help", category: "symbols" },
    { emoji: "❗", name: "exclamation mark important", category: "symbols" }
];

// Crisp WhatsApp Web Vector Icons
const Icons = {
    ChevronDown: () => (
        <svg viewBox="0 0 19 19" width="14" height="14" fill="currentColor">
            <path fillRule="evenodd" clipRule="evenodd" d="M4.2 6.7a.75.75 0 0 1 1.06 0L9.5 11l4.24-4.3a.75.75 0 1 1 1.06 1.06l-4.77 4.83a.75.75 0 0 1-1.06 0L4.2 7.76a.75.75 0 0 1 0-1.06z" />
        </svg>
    ),
    Info: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="8" x2="12" y2="8.01"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
        </svg>
    ),
    Reply: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 14L4 9l5-5"/>
            <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>
        </svg>
    ),
    Copy: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="11" height="11" rx="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
        </svg>
    ),
    React: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <path d="M8 15s1.5 2 4 2 4-2 4-2"/>
            <line x1="9" y1="9" x2="9.01" y2="9"/>
            <line x1="15" y1="9" x2="15.01" y2="9"/>
        </svg>
    ),
    Download: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
    ),
    Forward: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 10l5 5-5 5"/>
            <path d="M20 15H9.5A5.5 5.5 0 0 1 4 9.5v0A5.5 5.5 0 0 1 9.5 4H13"/>
        </svg>
    ),
    Pin: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="17" x2="12" y2="22"/>
            <path d="M5 17h14l-2-6V5a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v6l-2 6z"/>
        </svg>
    ),
    Star: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
    ),
    StarFilled: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="#f59e0b" stroke="#f59e0b" strokeWidth="1.5">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
    ),
    CheckSquare: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 11 12 14 22 4"/>
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
        </svg>
    ),
    Report: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
            <line x1="4" y1="22" x2="4" y2="15"/>
        </svg>
    ),
    Delete: () => (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
    ),
};

import { usePinMessageMutation, useUnpinMessageMutation } from "../../api/chatApi";

function formatSystemMessage(message, currentUserPhone, chat) {
    if (!message || !message.content) return "System notification";

    let data;
    try {
        data = typeof message.content === "string" && message.content.startsWith("{")
            ? JSON.parse(message.content)
            : null;
    } catch (e) {
        data = null;
    }

    if (!data || !data.action) {
        return message.content;
    }

    const participants = chat?.participants || [];
    const getDisplayName = (phone, storedName) => {
        if (!phone) return "Someone";
        if (phone === currentUserPhone) return "You";
        if (storedName && storedName !== phone) return storedName;
        const found = participants.find((p) => p.phone_number === phone || p.user_id === phone || p.id === phone);
        return found?.display_name || found?.username || found?.name || phone;
    };

    const getTargetDisplayName = (phone, storedName) => {
        if (!phone) return "someone";
        if (phone === currentUserPhone) return "you";
        if (storedName && storedName !== phone) return storedName;
        const found = participants.find((p) => p.phone_number === phone || p.user_id === phone || p.id === phone);
        return found?.display_name || found?.username || found?.name || phone;
    };

    const actor = getDisplayName(data.actor, data.actor_name);
    const target = getTargetDisplayName(data.target, data.target_name);

    switch (data.action) {
        case "CREATE_GROUP":
            return actor === "You"
                ? `You created group "${data.group_name || chat?.group_name || "Group"}"`
                : `${actor} created group "${data.group_name || chat?.group_name || "Group"}"`;
        case "ADD_PARTICIPANT":
            if (actor === "You") return `You added ${target}`;
            if (target === "you") return `${actor} added you`;
            return `${actor} added ${target}`;
        case "REMOVE_PARTICIPANT":
            if (actor === "You") return `You removed ${target}`;
            if (target === "you") return `${actor} removed you`;
            return `${actor} removed ${target}`;
        case "LEAVE_GROUP":
            if (actor === "You") return `You left`;
            return `${actor} left`;
        case "MAKE_ADMIN":
            if (actor === "You") return `You made ${target} a group admin`;
            if (target === "you") return `${actor} made you a group admin`;
            return `${target} is now a group admin`;
        case "DEMOTE_ADMIN":
            if (actor === "You") return `You removed ${target} as a group admin`;
            if (target === "you") return `${actor} removed you as a group admin`;
            return `${actor} removed ${target} as a group admin`;
        case "CHANGE_PERMISSION":
            return data.enabled
                ? `${actor} allowed all members to add participants`
                : `${actor} changed group settings so only admins can add participants`;
        case "CHANGE_GROUP_NAME":
            return `${actor} changed the subject to "${data.group_name || ""}"`;
        case "FRIEND_REQUEST_ACCEPTED":
            return actor === "You"
                ? `You accepted ${target}'s friend request. You are now connected!`
                : `${actor} accepted your friend request. You are now connected!`;
        default:
            return message.content;
    }
}

function MessageBubble({
    message,
    chatId,
    chat,
    recipient,
    currentUserPhone,
    currentUser,
    isGroup,
    onReply,
    onDelete,
    onReact,
    onRemoveReaction,
    onReport,
    onToggleStar,
    liveLocationUpdates = {},
    onStopLiveLocation,
    isSelectionMode = false,
    isSelected = false,
    selectedCount = 0,
    onToggleSelect,
    onStartSelection,
    onCancelSelection,
}) {
    const [showMenu, setShowMenu] = useState(false);
    const [showMoreEmojiPicker, setShowMoreEmojiPicker] = useState(false);
    const [emojiSearchTerm, setEmojiSearchTerm] = useState("");
    const [selectedEmojiCat, setSelectedEmojiCat] = useState("all");
    const [menuPos, setMenuPos] = useState("down"); // "down" | "up"
    const [menuCoords, setMenuCoords] = useState(null); // { top, left } for desktop/laptop/tablet
    const [maxMenuHeight, setMaxMenuHeight] = useState("310px");
    const [isHovered, setIsHovered] = useState(false);
    const [showMessageInfo, setShowMessageInfo] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showPinModal, setShowPinModal] = useState(false);
    const [showForwardModal, setShowForwardModal] = useState(false);
    const [pinDuration, setPinDuration] = useState("7d");
    const [isStarred, setIsStarred] = useState(Boolean(message?.is_starred));
    const [isPinned, setIsPinned] = useState(Boolean(message?.is_pinned));
    const [toastMessage, setToastMessage] = useState("");

    useEffect(() => {
        setIsStarred(Boolean(message?.is_starred));
    }, [message?.is_starred]);

    const [pinMessageMutation] = usePinMessageMutation();
    const [unpinMessageMutation] = useUnpinMessageMutation();

    const menuRef = useRef(null);
    const bubbleWrapperRef = useRef(null);

    const userObj = currentUser || { phone_number: currentUserPhone };
    const activeUserPhone = currentUserPhone || currentUser?.phone_number;
    const ownMessage = isOwnMessage(message, userObj);
    const isDeleted = Boolean(message?.deleted_for_everyone);
    const isCallMessage = checkIsCallMessage(message);

    const isSystemMessage = message?.type === "SYSTEM" || message?.message_type === "SYSTEM";

    if (isSystemMessage) {
        const formattedText = formatSystemMessage(message, activeUserPhone, chat);
        return (
            <div className="wa-system-message-row" id={`message-${message.id}`}>
                <div className="wa-system-message-pill">
                    <span className="wa-system-icon">🔒</span>
                    <span className="wa-system-text">{formattedText}</span>
                </div>
            </div>
        );
    }

    const senderName = getMessageSenderName(message);
    const senderAvatar = getMessageSenderAvatar(message);
    const showGroupSender = isGroup && !ownMessage;

    const attachmentUrl = message?.attachment_url || message?.media_url || message?.file_url;
    const hasAttachment = Boolean(attachmentUrl);

    const isLocationMsg =
        message?.type === "LOCATION" ||
        message?.message_type === "LOCATION" ||
        message?.location_latitude != null ||
        (typeof message?.content === "string" &&
            (message.content.startsWith('{"type":"location"') ||
                message.content.startsWith('{"type":"live_location"')));

    const isPollMsg =
        message?.type === "POLL" ||
        message?.message_type === "POLL" ||
        (typeof message?.content === "string" &&
            (message.content.startsWith('{"type":"poll"') || message.content.includes('"type":"poll"'))) ||
        (typeof message?.content === "object" && message?.content?.type === "poll");

    const hasMedia = Boolean(
        hasAttachment ||
        isLocationMsg ||
        message?.type === "IMAGE" ||
        message?.type === "VIDEO" ||
        message?.type === "AUDIO" ||
        message?.type === "DOCUMENT" ||
        message?.type === "FILE" ||
        Boolean(message?.media_url)
    );

    // Reactions aggregation (combines default options + any custom reacted emojis)
    const reactionsList = Array.isArray(message?.reactions) ? message.reactions : [];

    const uniqueReactionEmojis = Array.from(
        new Set([...EMOJI_OPTIONS, ...reactionsList.map((r) => r.emoji)])
    );

    const reactionSummary = uniqueReactionEmojis.map((emoji) => {
        const matching = reactionsList.filter((r) => r.emoji === emoji);
        const userReacted = matching.some((r) => r.user_id === activeUserPhone);
        return { emoji, count: matching.length, userReacted };
    }).filter((r) => r.count > 0);

    const filteredEmojis = EXTENDED_EMOJIS.filter((item) => {
        const matchesCat =
            selectedEmojiCat === "all"
                ? true
                : selectedEmojiCat === "popular"
                ? item.category === "popular"
                : selectedEmojiCat === "smileys"
                ? item.category === "smileys" || item.category === "popular"
                : item.category === selectedEmojiCat;

        const matchesSearch = emojiSearchTerm.trim()
            ? item.name.toLowerCase().includes(emojiSearchTerm.toLowerCase().trim()) ||
              item.emoji.includes(emojiSearchTerm.trim())
            : true;

        return matchesCat && matchesSearch;
    });

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => {
            setToastMessage("");
        }, 2000);
    };

    const handleEmojiClick = (emoji) => {
        const existing = reactionsList.find((r) => r.user_id === activeUserPhone && r.emoji === emoji);
        if (existing) {
            onRemoveReaction?.(message.id);
        } else {
            onReact?.(message.id, emoji);
        }
        setShowMenu(false);
        setShowMoreEmojiPicker(false);
    };

    const handleCopyText = () => {
        const text = message?.content || message?.text || "";
        if (text) {
            navigator.clipboard.writeText(text);
            showToast("Copied to clipboard");
        }
        setShowMenu(false);
    };

    const handleForwardMessage = () => {
        setShowMenu(false);
        setShowForwardModal(true);
    };

    const handleToggleStar = () => {
        const next = !isStarred;
        setIsStarred(next);
        setShowMenu(false);
        if (onToggleStar) {
            onToggleStar(message.id, next ? "star" : "unstar");
        }
        showToast(next ? "Message starred" : "Message unstarred");
    };

    const pinnerPhone = message?.pinned_by;
    const canModifyThisPin =
        !message?.is_pinned ||
        !pinnerPhone ||
        pinnerPhone === activeUserPhone ||
        currentUser?.system_role === "SYSTEM_ADMIN";

    const handleTogglePin = async () => {
        setShowMenu(false);
        if (isPinned) {
            if (!canModifyThisPin) {
                showToast("Only the user who pinned this message can modify or unpin it");
                return;
            }
            try {
                const targetChatId = chatId || message?.chat_id;
                await unpinMessageMutation({
                    chatId: targetChatId,
                    messageId: message.id,
                }).unwrap();
                setIsPinned(false);
                showToast("Unpinned message");
            } catch (err) {
                console.error("Unpin error:", err);
                showToast(err?.data?.error || "Could not unpin message");
            }
        } else {
            setShowPinModal(true);
        }
    };

    const handleConfirmPin = async () => {
        try {
            const targetChatId = chatId || message?.chat_id;
            await pinMessageMutation({
                chatId: targetChatId,
                messageId: message.id,
                duration: pinDuration,
            }).unwrap();
            setIsPinned(true);
            setShowPinModal(false);
            const durationLabel =
                pinDuration === "24h"
                    ? "24 hours"
                    : pinDuration === "7d"
                    ? "7 days"
                    : "30 days";
            showToast(`Pinned message for ${durationLabel}`);
        } catch (err) {
            console.error("Pin error:", err);
            showToast(err?.data?.error || "Could not pin message");
        }
    };

    const calculateMenuPosition = (triggerEl) => {
        if (typeof window === "undefined") return;
        if (window.innerWidth <= 768) {
            setMenuCoords(null);
            setMenuPos("down");
            return;
        }

        const targetEl = triggerEl || bubbleWrapperRef.current;
        if (!targetEl) return;

        const rect = targetEl.getBoundingClientRect();
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        const headerHeight = 65;
        const composerHeight = 75;
        const menuWidth = 240;
        const estimatedHeight = 360;

        const spaceBelow = windowHeight - rect.bottom - composerHeight;
        const spaceAbove = rect.top - headerHeight;

        // WhatsApp Web standard behavior:
        // Open downwards by default (top and middle of screen).
        // Only flip upwards when near the bottom where space below is cramped (< 180px) and space above is larger.
        const openDown = spaceBelow >= 180 || spaceBelow >= spaceAbove;

        const bubbleEl = bubbleWrapperRef.current?.querySelector(".message-bubble") || bubbleWrapperRef.current;
        const bubbleRect = bubbleEl?.getBoundingClientRect() || rect;

        let top = "auto";
        let bottom = "auto";
        let maxHeight = undefined;

        if (openDown) {
            // Anchor menu top directly 4px below the chevron / message
            top = `${Math.round(rect.bottom + 4)}px`;
            bottom = "auto";
            const availableBelow = Math.max(160, windowHeight - (rect.bottom + 4) - composerHeight - 8);
            maxHeight = `${Math.round(availableBelow)}px`;
        } else {
            // Anchor menu bottom directly 4px above the message bubble
            const bottomPx = Math.max(composerHeight + 4, windowHeight - bubbleRect.top + 4);
            bottom = `${Math.round(bottomPx)}px`;
            top = "auto";
            const availableAbove = Math.max(160, bubbleRect.top - headerHeight - 12);
            maxHeight = `${Math.round(availableAbove)}px`;
        }

        let left;
        if (ownMessage) {
            left = rect.right - menuWidth;
        } else {
            left = bubbleRect ? bubbleRect.left : rect.left;
        }
        left = Math.max(12, Math.min(left, windowWidth - menuWidth - 16));

        setMenuPos(openDown ? "down" : "up");
        setMenuCoords({ top, bottom, left: `${Math.round(left)}px`, maxHeight });
    };

    const longPressTimerRef = useRef(null);
    const touchStartRef = useRef(null);
    const longPressTriggeredRef = useRef(false);

    const LONG_PRESS_DELAY = 420;
    const MOVE_THRESHOLD = 20;

    const clearLongPressTimer = () => {
        if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    // Mobile touch start
    const handleTouchStart = (e) => {
        if (isCallMessage) return;
        if (isSelectionMode) return; // Tap handles additional selection

        const touch = e.touches?.[0];
        if (!touch) return;

        console.log("TOUCH START", message.id);
        longPressTriggeredRef.current = false;

        touchStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
        };

        clearLongPressTimer();

        longPressTimerRef.current = setTimeout(() => {
            console.log("LONG PRESS FIRED", message.id);
            longPressTriggeredRef.current = true;

            onStartSelection?.(message.id);

            try {
                navigator.vibrate?.(30);
            } catch (err) {}

            clearLongPressTimer();
        }, LONG_PRESS_DELAY);
    };

    // Mobile touch move (cancels if user scrolls > 20px)
    const handleTouchMove = (e) => {
        if (!touchStartRef.current) return;

        const touch = e.touches?.[0];
        if (!touch) return;

        const dx = touch.clientX - touchStartRef.current.x;
        const dy = touch.clientY - touchStartRef.current.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > MOVE_THRESHOLD) {
            clearLongPressTimer();
        }
    };

    // Mobile touch end
    const handleTouchEnd = () => {
        console.log("TOUCH END", message.id);
        clearLongPressTimer();
        touchStartRef.current = null;
    };

    // Mobile touch cancel
    const handleTouchCancel = () => {
        clearLongPressTimer();
        touchStartRef.current = null;
    };

    // Desktop pointer / mouse support (ignored for touch devices)
    const handlePointerDown = (e) => {
        if (e.pointerType === "touch") return; // Handled by onTouch*
        if (isCallMessage || isSelectionMode) return;

        longPressTriggeredRef.current = false;
        touchStartRef.current = { x: e.clientX, y: e.clientY };

        clearLongPressTimer();
        longPressTimerRef.current = setTimeout(() => {
            longPressTriggeredRef.current = true;
            onStartSelection?.(message.id);
            clearLongPressTimer();
        }, LONG_PRESS_DELAY);
    };

    const handlePointerMove = (e) => {
        if (e.pointerType === "touch" || !touchStartRef.current) return;
        const dx = e.clientX - touchStartRef.current.x;
        const dy = e.clientY - touchStartRef.current.y;
        if (Math.sqrt(dx * dx + dy * dy) > MOVE_THRESHOLD) {
            clearLongPressTimer();
        }
    };

    const handlePointerUp = (e) => {
        if (e.pointerType === "touch") return;
        clearLongPressTimer();
        touchStartRef.current = null;
    };

    // Cleanup timers on unmount
    useEffect(() => {
        return () => {
            clearLongPressTimer();
        };
    }, []);

    // Prevent synthetic click after long press & toggle selection
    const handleMessageClick = (e) => {
        console.log("CLICK", message.id);
        if (longPressTriggeredRef.current) {
            e.preventDefault();
            e.stopPropagation();
            longPressTriggeredRef.current = false;
            return;
        }

        if (isSelectionMode && !isCallMessage) {
            e.preventDefault();
            e.stopPropagation();
            onToggleSelect?.(message.id);
        }
    };

    const handleChevronClick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (typeof window !== "undefined" && window.innerWidth <= 768) {
            onStartSelection?.(message.id);
            return;
        }
        if (!showMenu) {
            calculateMenuPosition(e.currentTarget);
        }
        setShowMenu((prev) => !prev);
    };

    const handleContextMenu = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isCallMessage) return;
        if (isSelectionMode) {
            onToggleSelect?.(message.id);
            return;
        }
        onStartSelection?.(message.id);
    };

    // Close menu when clicking outside, or on window scroll / resize
    useEffect(() => {
        if (!showMenu) return;

        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowMenu(false);
            }
        };

        const handleDismiss = (e) => {
            // Ignore scroll events originating from inside the dropdown menu itself
            if (e && e.target && menuRef.current && (menuRef.current === e.target || menuRef.current.contains(e.target))) {
                return;
            }
            setShowMenu(false);
        };

        document.addEventListener("mousedown", handleClickOutside);
        window.addEventListener("scroll", handleDismiss, true);
        window.addEventListener("resize", handleDismiss);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            window.removeEventListener("scroll", handleDismiss, true);
            window.removeEventListener("resize", handleDismiss);
        };
    }, [showMenu]);

    const handleJumpToRepliedMessage = (e) => {
        e.stopPropagation();
        const targetId = message?.repliedMessage?.id || message?.reply_to_id;
        if (!targetId) return;

        const targetElement = document.getElementById(`message-${targetId}`);
        if (targetElement) {
            targetElement.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
            targetElement.classList.add("wa-pinned-highlight");
            setTimeout(() => {
                targetElement.classList.remove("wa-pinned-highlight");
            }, 2000);
        }
    };

    const renderStatus = () => {
        if (!ownMessage || isDeleted) return null;
        const status = message?.status || "SENT";
        if (status === "READ") {
            return <span className="message-status read" title="Read">✓✓</span>;
        }
        if (status === "DELIVERED") {
            return <span className="message-status delivered" title="Delivered">✓✓</span>;
        }
        return <span className="message-status sent" title="Sent">✓</span>;
    };

    return (
        <article
            className={`message-row ${ownMessage ? "message-row-own own" : "message-row-other other"} ${isSelectionMode ? "selection-mode" : ""} ${isSelected ? "selected message-row-selected" : ""} ${isCallMessage ? "is-call-msg not-selectable" : ""}`}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchCancel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handleMessageClick}
            onContextMenu={handleContextMenu}
        >
            {isSelectionMode && !isCallMessage && (
                <div
                    className="message-selection-checkbox-wrap"
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleSelect?.(message.id);
                    }}
                >
                    <div className={`wa-custom-checkbox ${isSelected ? "checked" : ""}`}>
                        {isSelected && (
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        )}
                    </div>
                </div>
            )}

            {showGroupSender && (
                <div className="message-sender-avatar">
                    {senderAvatar ? (
                        <img src={senderAvatar} alt="" width="32" height="32" />
                    ) : (
                        <span>{senderName.charAt(0).toUpperCase() || "?"}</span>
                    )}
                </div>
            )}

            <div className="message-content-column">
                {showGroupSender && (
                    <div className="message-sender-name">{senderName}</div>
                )}

                <div
                    ref={bubbleWrapperRef}
                    className="message-bubble-wrapper"
                >
                    {/* WhatsApp Mobile Floating Reaction Bar for Single Selected Message */}
                    {isSelected && isSelectionMode && selectedCount === 1 && !isDeleted && !isCallMessage && (
                        <div
                            className={`wa-floating-reaction-bar ${ownMessage ? "own" : "other"}`}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {EMOJI_OPTIONS.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    className="wa-floating-emoji-btn"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleEmojiClick(emoji);
                                        onCancelSelection?.();
                                    }}
                                >
                                    {emoji}
                                </button>
                            ))}
                            <button
                                type="button"
                                className="wa-floating-emoji-btn wa-plus-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowMoreEmojiPicker(true);
                                }}
                                title="More reactions"
                            >
                                +
                            </button>
                        </div>
                    )}

                    <div className={isDeleted ? "message-bubble deleted" : "message-bubble"}>
                        {/* WhatsApp Chevron Dropdown Arrow */}
                        {!isSelectionMode && (
                            <button
                                type="button"
                                className={`message-chevron-btn ${showMenu ? "menu-open" : ""} ${hasMedia ? "on-media" : ""}`}
                                onClick={handleChevronClick}
                                aria-label="Message options"
                                title="Message options"
                            >
                                <Icons.ChevronDown />
                            </button>
                        )}

                        {!isDeleted && (message?.repliedMessage || message?.reply_to_id) && (
                            <div
                                className="replied-message-box"
                                onClick={handleJumpToRepliedMessage}
                                title="Click to view original message"
                                style={{ cursor: "pointer" }}
                            >
                                <span className="replied-sender">
                                    {message.repliedMessage?.sender?.display_name || message.repliedMessage?.sender_id || "Replied message"}
                                </span>
                                <p className="replied-content">
                                    {getMessageLabel(message.repliedMessage)}
                                </p>
                            </div>
                        )}

                        {isDeleted ? (
                            <p className="message-content deleted-text">
                                This message was deleted
                            </p>
                        ) : (
                            <MessageContent message={message} chat={chat} recipient={recipient} liveLocationUpdates={liveLocationUpdates} onStopLiveLocation={onStopLiveLocation} />
                        )}

                        <div className="message-meta-row">
                            {!isDeleted && isStarred && <span className="meta-icon star-icon" title="Starred">⭐</span>}
                            {!isDeleted && isPinned && <span className="meta-icon pin-icon" title="Pinned">📌</span>}
                            {message?.created_at && (
                                <time className="message-time">
                                    {new Date(message.created_at).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </time>
                            )}
                            {renderStatus()}
                        </div>

                        {!isDeleted && reactionSummary.length > 0 && (
                            <div className="message-reactions-bar">
                                {reactionSummary.map((item) => (
                                    <button
                                        key={item.emoji}
                                        type="button"
                                        className={item.userReacted ? "reaction-badge active" : "reaction-badge"}
                                        onClick={() => handleEmojiClick(item.emoji)}
                                    >
                                        <span>{item.emoji}</span>
                                        <span className="reaction-count">{item.count}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Authentic WhatsApp Web Popover Dropdown Menu & Reaction Bar */}
                    {showMenu && (
                        <>
                            <div
                                className="wa-dropdown-backdrop"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowMenu(false);
                                }}
                            />
                            <div
                                ref={menuRef}
                                className={`wa-dropdown-menu pos-${menuPos} ${ownMessage ? "own" : "other"}`}
                                onWheel={(e) => e.stopPropagation()}
                                onTouchMove={(e) => e.stopPropagation()}
                                style={
                                    menuCoords
                                        ? {
                                              top: menuCoords.top || "auto",
                                              bottom: menuCoords.bottom || "auto",
                                              left: menuCoords.left,
                                              right: "auto",
                                              maxHeight: menuCoords.maxHeight || undefined,
                                          }
                                        : undefined
                                }
                            >
                                <div className="wa-sheet-handle-bar">
                                    <div className="wa-sheet-handle" />
                                </div>
                            {/* Top Emoji Reaction Bar */}
                            {!isDeleted && (
                                <>
                                    <div className="wa-reaction-row">
                                        {EMOJI_OPTIONS.map((emoji) => (
                                            <button
                                                key={emoji}
                                                type="button"
                                                className="wa-emoji-btn"
                                                onClick={() => handleEmojiClick(emoji)}
                                            >
                                                {emoji}
                                            </button>
                                        ))}
                                        <button
                                            type="button"
                                            className="wa-emoji-btn wa-plus-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setShowMoreEmojiPicker(true);
                                                setShowMenu(false);
                                            }}
                                            title="More reactions"
                                        >
                                            +
                                        </button>
                                    </div>

                                    <div className="wa-menu-divider" />
                                </>
                            )}

                            {/* Action Items List */}
                            <div className="wa-menu-items">
                                {isDeleted ? (
                                    <>
                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                setShowMenu(false);
                                                onStartSelection?.(message.id);
                                            }}
                                        >
                                            <Icons.CheckSquare />
                                            <span>Select message</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item danger"
                                            onClick={() => {
                                                setShowMenu(false);
                                                setShowDeleteModal(true);
                                            }}
                                        >
                                            <Icons.Delete />
                                            <span>Delete</span>
                                        </button>
                                    </>
                                ) : isCallMessage ? (
                                    <>
                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                setShowMessageInfo(true);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.Info />
                                            <span>Message info</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                onReply?.(message);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.Reply />
                                            <span>Reply</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setShowMoreEmojiPicker(true);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.React />
                                            <span>React</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item danger"
                                            onClick={() => {
                                                setShowMenu(false);
                                                setShowDeleteModal(true);
                                            }}
                                        >
                                            <Icons.Delete />
                                            <span>Delete</span>
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                setShowMessageInfo(true);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.Info />
                                            <span>Message info</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                onReply?.(message);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.Reply />
                                            <span>Reply</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setShowMoreEmojiPicker(true);
                                                setShowMenu(false);
                                            }}
                                        >
                                            <Icons.React />
                                            <span>React</span>
                                        </button>

                                        {!isLocationMsg && !isPollMsg && (message?.content || message?.text) && (
                                            <button
                                                type="button"
                                                className="wa-action-item"
                                                onClick={handleCopyText}
                                            >
                                                <Icons.Copy />
                                                <span>Copy</span>
                                            </button>
                                        )}

                                        {hasAttachment && (
                                            <a
                                                href={attachmentUrl}
                                                download
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="wa-action-item"
                                                onClick={() => setShowMenu(false)}
                                            >
                                                <Icons.Download />
                                                <span>Download</span>
                                            </a>
                                        )}

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={handleForwardMessage}
                                        >
                                            <Icons.Forward />
                                            <span>Forward</span>
                                        </button>

                                        {isPinned ? (
                                            canModifyThisPin ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="wa-action-item"
                                                        onClick={handleTogglePin}
                                                    >
                                                        <Icons.Pin />
                                                        <span>Unpin</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="wa-action-item"
                                                        onClick={() => {
                                                            setShowMenu(false);
                                                            setShowPinModal(true);
                                                        }}
                                                    >
                                                        <Icons.Pin />
                                                        <span>Change Pin duration</span>
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="wa-action-item"
                                                    disabled
                                                    title="Only group admins can pin/unpin messages"
                                                >
                                                    <Icons.Pin />
                                                    <span>Pinned (Admin only)</span>
                                                </button>
                                            )
                                        ) : (
                                            canModifyThisPin ? (
                                                <button
                                                    type="button"
                                                    className="wa-action-item"
                                                    onClick={() => {
                                                        setShowMenu(false);
                                                        setShowPinModal(true);
                                                    }}
                                                >
                                                    <Icons.Pin />
                                                    <span>Pin</span>
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="wa-action-item"
                                                    disabled
                                                    title="Only group admins can pin/unpin messages"
                                                >
                                                    <Icons.Pin />
                                                    <span>Pin (Admin only)</span>
                                                </button>
                                            )
                                        )}

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={handleToggleStar}
                                        >
                                            {isStarred ? <Icons.StarFilled /> : <Icons.Star />}
                                            <span>{isStarred ? "Unstar" : "Star"}</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="wa-action-item"
                                            onClick={() => {
                                                setShowMenu(false);
                                                onStartSelection?.(message.id);
                                            }}
                                        >
                                            <Icons.CheckSquare />
                                            <span>Select message</span>
                                        </button>

                                        {onReport && !ownMessage && (
                                            <button
                                                type="button"
                                                className="wa-action-item danger"
                                                onClick={() => {
                                                    setShowMenu(false);
                                                    onReport?.(message);
                                                }}
                                            >
                                                <Icons.Report />
                                                <span>Report</span>
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            className="wa-action-item danger"
                                            onClick={() => {
                                                setShowMenu(false);
                                                setShowDeleteModal(true);
                                            }}
                                        >
                                            <Icons.Delete />
                                            <span>Delete</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </>
                )}
                </div>
            </div>

            {/* Quick Action Toast */}
            {toastMessage && (
                <div className="whatsapp-bubble-toast">
                    {toastMessage}
                </div>
            )}

            {/* WhatsApp Message Info Modal */}
            <MessageInfoModal
                open={showMessageInfo}
                onClose={() => setShowMessageInfo(false)}
                message={message}
                currentUser={currentUser}
            />

            {/* WhatsApp Delete Confirmation Dialog Modal */}
            {showDeleteModal && (
                <div className="whatsapp-delete-modal-backdrop" onClick={() => setShowDeleteModal(false)}>
                    <div className="whatsapp-delete-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="whatsapp-delete-modal-header">
                            <h3>Delete message?</h3>
                        </div>
                        <div className="whatsapp-delete-modal-body">
                            <p>Select how you want to delete this message:</p>
                            <div className="whatsapp-delete-actions">
                                {ownMessage && !isDeleted && (
                                    <button
                                        type="button"
                                        className="whatsapp-delete-btn danger"
                                        onClick={() => {
                                            onDelete?.(message.id, "everyone");
                                            setShowDeleteModal(false);
                                        }}
                                    >
                                        Delete for everyone
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="whatsapp-delete-btn secondary"
                                    onClick={() => {
                                        onDelete?.(message.id, "me");
                                        setShowDeleteModal(false);
                                    }}
                                >
                                    Delete for me
                                </button>
                                <button
                                    type="button"
                                    className="whatsapp-delete-btn cancel"
                                    onClick={() => setShowDeleteModal(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* WhatsApp Pin Duration Selection Modal */}
            {showPinModal && (
                <div className="whatsapp-pin-modal-backdrop" onClick={() => setShowPinModal(false)}>
                    <div className="whatsapp-pin-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="whatsapp-pin-modal-header">
                            <h3>Choose how long your pin lasts</h3>
                            <p className="whatsapp-pin-modal-sub">You can unpin at any time.</p>
                        </div>

                        <div className="whatsapp-pin-options">
                            <label className={`whatsapp-pin-radio-option ${pinDuration === "24h" ? "selected" : ""}`}>
                                <input
                                    type="radio"
                                    name="pinDuration"
                                    value="24h"
                                    checked={pinDuration === "24h"}
                                    onChange={() => setPinDuration("24h")}
                                />
                                <span className="whatsapp-radio-custom" />
                                <span className="whatsapp-pin-label">24 hours</span>
                            </label>

                            <label className={`whatsapp-pin-radio-option ${pinDuration === "7d" ? "selected" : ""}`}>
                                <input
                                    type="radio"
                                    name="pinDuration"
                                    value="7d"
                                    checked={pinDuration === "7d"}
                                    onChange={() => setPinDuration("7d")}
                                />
                                <span className="whatsapp-radio-custom" />
                                <span className="whatsapp-pin-label">7 days</span>
                            </label>

                            <label className={`whatsapp-pin-radio-option ${pinDuration === "30d" ? "selected" : ""}`}>
                                <input
                                    type="radio"
                                    name="pinDuration"
                                    value="30d"
                                    checked={pinDuration === "30d"}
                                    onChange={() => setPinDuration("30d")}
                                />
                                <span className="whatsapp-radio-custom" />
                                <span className="whatsapp-pin-label">30 days</span>
                            </label>
                        </div>

                        <div className="whatsapp-pin-modal-footer">
                            <button
                                type="button"
                                className="whatsapp-pin-btn-cancel"
                                onClick={() => setShowPinModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="whatsapp-pin-btn-submit"
                                onClick={handleConfirmPin}
                            >
                                Pin
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* WhatsApp Reaction Emoji Picker Modal */}
            {showMoreEmojiPicker && (
                <div
                    className="whatsapp-reaction-picker-backdrop"
                    onClick={() => setShowMoreEmojiPicker(false)}
                >
                    <div
                        className="whatsapp-reaction-picker-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="whatsapp-reaction-picker-header">
                            <div className="whatsapp-reaction-search-box">
                                <span className="search-icon">🔍</span>
                                <input
                                    type="text"
                                    placeholder="Search emojis..."
                                    value={emojiSearchTerm}
                                    onChange={(e) => setEmojiSearchTerm(e.target.value)}
                                    autoFocus
                                />
                                {emojiSearchTerm && (
                                    <button
                                        type="button"
                                        className="search-clear-btn"
                                        onClick={() => setEmojiSearchTerm("")}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                className="whatsapp-reaction-close-btn"
                                onClick={() => setShowMoreEmojiPicker(false)}
                            >
                                ✕
                            </button>
                        </div>

                        {/* Category Tabs */}
                        <div className="whatsapp-reaction-categories">
                            {EMOJI_CATEGORIES.map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    className={`reaction-cat-tab ${selectedEmojiCat === cat.id ? "active" : ""}`}
                                    onClick={() => setSelectedEmojiCat(cat.id)}
                                >
                                    {cat.label}
                                </button>
                            ))}
                        </div>

                        {/* Emoji Grid */}
                        <div className="whatsapp-reaction-grid">
                            {filteredEmojis.map((item) => (
                                <button
                                    key={item.emoji + item.name}
                                    type="button"
                                    className="whatsapp-reaction-grid-btn"
                                    onClick={() => handleEmojiClick(item.emoji)}
                                    title={item.name}
                                >
                                    {item.emoji}
                                </button>
                            ))}
                            {filteredEmojis.length === 0 && (
                                <div className="whatsapp-reaction-no-results">
                                    No emojis found for "{emojiSearchTerm}"
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <ForwardMessageModal
                open={showForwardModal}
                onClose={() => setShowForwardModal(false)}
                message={message}
                onSuccess={(msg) => showToast(msg)}
            />
        </article>
    );
}

export default MessageBubble;
