import {
    useMemo,
    useEffect,
    useRef,
    useState,
    useCallback,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./ChatWindow.css";

import { useDispatch, useSelector } from "react-redux";

import { baseApi } from "../../api/baseApi";

import {
    useGetChatByIdQuery,
    useGetPinnedMessagesQuery,
    useUnpinMessageMutation,
    useToggleStarMessageMutation,
    useBatchToggleStarMessagesMutation,
    useMarkChatAsReadMutation,
} from "../../api/chatApi";

import {
    useGetMessagesQuery,
    useSendMessageMutation,
    useUploadMessageMutation,
} from "../../api/messageApi";

import { useGetContactsQuery } from "../../api/contactApi";
import { useGetFriendRequestsQuery } from "../../api/friendRequestApi";
import { getFriendshipState, FRIENDSHIP_STATE } from "../../utils/friendship";

import useAuth
    from "../../hooks/useAuth";

import { useStartAudioCall } from "../../hooks/useStartAudioCall";
import { useStartVideoCall } from "../../hooks/useStartVideoCall";
import { useGroupCall } from "../../hooks/useGroupCall";
import { selectGroupCallInProgress } from "../../store/selectors/groupCallSelectors";
import { CALL_PHASES } from "../../webrtc/callConstants";

import {
    getChatDisplayData,
    getGroupInitial,
    getGroupMetadata,
    getTypingText,
    formatLastSeen,
    isMessageCallOrSystem,
    isCallMessage,
    isOwnMessage,
    getMessageLabel,
} from "../../utils/chatHelpers";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

import { API_URL } from "../../utils/constants";

import {
    getSocket,
} from "../../socket/socketClient";

import { openWhiteboard } from "../../store/slices/whiteboardSlice";
import WhiteboardPanel from "../whiteboard/WhiteboardPanel";

import MessageBubble
    from "./MessageBubble";

import MessageComposer
    from "./MessageComposer";

import GroupDetailsPanel
    from "./GroupDetailsPanel";

import ReportModal
    from "../reports/ReportModal";

import ForwardMessageModal
    from "./ForwardMessageModal";

import MessageInfoModal
    from "./MessageInfoModal";

import PinMessageModal
    from "./PinMessageModal";

import PinnedMessageBar
    from "./PinnedMessageBar";


function ChatWindow({
    chatId,
    onBack,
}) {
    const [searchParams] = useSearchParams();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const messageEndRef = useRef(null);

    const [realtimeMessages, setRealtimeMessages] = useState([]);
    const [hiddenMessageIds, setHiddenMessageIds] = useState(new Set());
    const [typingUsers, setTypingUsers] = useState(new Set());
    const [replyingTo, setReplyingTo] = useState(null);
    const [isGroupDetailsOpen, setIsGroupDetailsOpen] = useState(false);
    const [showCallMenu, setShowCallMenu] = useState(false);
    const callMenuRef = useRef(null);

    // Multi-message selection mode (single source of truth)
    const [selectedMessageIds, setSelectedMessageIds] = useState(() => new Set());
    const isSelectionMode = selectedMessageIds.size > 0;
    const [showBatchDeleteModal, setShowBatchDeleteModal] = useState(false);
    const [showForwardModal, setShowForwardModal] = useState(false);
    const [infoModalMessage, setInfoModalMessage] = useState(null);
    const [pinModalMessage, setPinModalMessage] = useState(null);
    const [showSelectionMoreMenu, setShowSelectionMoreMenu] = useState(false);
    const selectionMoreMenuRef = useRef(null);
    const [chatToastMessage, setChatToastMessage] = useState("");


    const [batchToggleStarMessagesMutation] = useBatchToggleStarMessagesMutation();

    const showChatToast = useCallback((msg) => {
        setChatToastMessage(msg);
        setTimeout(() => {
            setChatToastMessage("");
        }, 2500);
    }, []);

    // Live location updates: messageId → { lat, lng, address, expires_at, stopped }
    const [liveLocationUpdates, setLiveLocationUpdates] = useState({});

    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const searchWrapRef = useRef(null);
    const searchBtnRef = useRef(null);
    const searchInputRef = useRef(null);
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const moreMenuRef = useRef(null);

    const [reportModalState, setReportModalState] = useState({
        isOpen: false,
        target: null,
    });

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (callMenuRef.current && !callMenuRef.current.contains(event.target)) {
                setShowCallMenu(false);
            }
            if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
                setShowMoreMenu(false);
            }
            if (selectionMoreMenuRef.current && !selectionMoreMenuRef.current.contains(event.target)) {
                setShowSelectionMoreMenu(false);
            }
            if (
                showSearch &&
                searchWrapRef.current &&
                !searchWrapRef.current.contains(event.target) &&
                searchBtnRef.current &&
                !searchBtnRef.current.contains(event.target)
            ) {
                setShowSearch(false);
                setSearchQuery("");
            }
        };
        if (showCallMenu || showMoreMenu || showSearch || showSelectionMoreMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showCallMenu, showMoreMenu, showSearch, showSelectionMoreMenu]);


    const handleReportUser = (userToReport) => {
        if (!userToReport || !chat) return;
        setReportModalState({
            isOpen: true,
            target: {
                user: userToReport,
                chat: chat,
            },
        });
    };

    const handleReportMessage = (msg) => {
        if (!msg || !chat) return;

        const senderPhone = msg.sender_id || msg.sender?.phone_number;
        let senderUser = msg.sender;

        if (!senderUser && Array.isArray(chat?.participants)) {
            senderUser = chat.participants.find(
                (p) => p.phone_number === senderPhone || p.user_id === senderPhone
            );
        }

        const reportedUser = {
            phone_number: senderPhone,
            display_name: senderUser?.display_name || msg.sender_name || senderPhone || "User",
            avatar_url: senderUser?.avatar_url || msg.sender_avatar || null,
        };

        setReportModalState({
            isOpen: true,
            target: {
                user: reportedUser,
                chat: chat,
                message: msg,
            },
        });
    };

    const {
        user: currentUser,
    } =
        useAuth();

    const { startAudioCall } = useStartAudioCall();
    const { startVideoCall } = useStartVideoCall();
    const { startOrJoinGroupCall } = useGroupCall();

    const callPhase = useSelector((state) => state.call?.phase);
    const groupCallInProgress = useSelector(selectGroupCallInProgress);
    const callInProgress =
        callPhase &&
        callPhase !== CALL_PHASES.IDLE &&
        callPhase !== CALL_PHASES.ENDED &&
        callPhase !== CALL_PHASES.FAILED;

    const isWhiteboardOpen = useSelector((state) => state.whiteboard.isOpen);
    const whiteboardChatId = useSelector((state) => state.whiteboard.chatId);


    const {
        data: pinnedMessagesRes,
        refetch: refetchPinnedMessages,
    } = useGetPinnedMessagesQuery(chatId, { skip: !chatId });

    const pinnedMessages = useMemo(() => {
        if (Array.isArray(pinnedMessagesRes)) return pinnedMessagesRes;
        if (Array.isArray(pinnedMessagesRes?.data)) return pinnedMessagesRes.data;
        return [];
    }, [pinnedMessagesRes]);

    const [unpinMessage] = useUnpinMessageMutation();

    const handleUnpinPinnedMessage = async (msgId) => {
        try {
            await unpinMessage({ chatId, messageId: msgId }).unwrap();
        } catch (err) {
            console.error("Unpin message error:", err);
        }
    };

    const {
        data: chat,
        isLoading: isChatLoading,
        isError: isChatError,
        error: chatError,
        refetch: refetchChat,
    } =
        useGetChatByIdQuery(
            chatId,
            {
                skip: !chatId,
            }
        );


    const {
        data: rawMessages,
        isLoading: isMessagesLoading,
        isError: isMessagesError,
        error: messagesError,
        refetch: refetchMessages,
    } =
        useGetMessagesQuery(
            {
                chatId,
                limit: 50,
                offset: 0,
            },
            {
                skip: !chatId,
            }
        );


    const [sendRestMessage, { isLoading: isSendingRest }] =
        useSendMessageMutation();

    const [uploadMessage, { isLoading: isUploading }] =
        useUploadMessageMutation();

    const [markChatAsRead] = useMarkChatAsReadMutation();


    // Reset local state & mark chat as read on chat switch or search toggle
    useEffect(() => {
        setRealtimeMessages([]);
        setHiddenMessageIds(new Set());
        setTypingUsers(new Set());
        setReplyingTo(null);
        setIsGroupDetailsOpen(false);
        setShowMoreMenu(false);
        setShowCallMenu(false);
        setSelectedMessageIds(new Set());
        setShowBatchDeleteModal(false);

        const shouldSearch = searchParams.get("search") === "true";
        setShowSearch(shouldSearch);
        setSearchQuery("");

        if (shouldSearch) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 150);
            return () => clearTimeout(timer);
        }

        if (chatId) {
            markChatAsRead({ chatId }).unwrap().catch(() => {});
        }
    }, [chatId, searchParams, markChatAsRead]);

    useEffect(() => {
        if (showSearch && searchInputRef.current) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [showSearch]);


    // Socket room join & listeners (receiveMessage, typing, stopTyping, messageSeen, messageDeleted, messageReaction)
    useEffect(() => {
        const socket = getSocket();

        if (!socket || !chatId) {
            return;
        }

        const joinRoom = () => {
            socket.emit("join", {
                chat_id: chatId,
            });

            // Emit initial messageSeen when joining room
            socket.emit("messageSeen", {
                chat_id: chatId,
            });
            markChatAsRead({ chatId }).unwrap().catch(() => {});
        };

        joinRoom();
        socket.on("connect", joinRoom);

        const handleReceiveMessage = (incomingMessage) => {
            if (!incomingMessage) return;

            console.log("receiveMessage fired", incomingMessage.id);

            if (Number(incomingMessage.chat_id) !== Number(chatId)) {
                dispatch(
                    baseApi.util.invalidateTags([
                        {
                            type: "Chat",
                            id: "LIST",
                        },
                    ])
                );
                return;
            }

            setRealtimeMessages((prev) => {
                const exists = prev.some((msg) => Number(msg.id) === Number(incomingMessage.id));
                if (exists) {
                    return prev.map((msg) => (Number(msg.id) === Number(incomingMessage.id) ? incomingMessage : msg));
                }
                return [...prev, incomingMessage];
            });

            // Automatically mark incoming messages as read when window is open
            if (incomingMessage.sender_id !== currentUser?.phone_number) {
                socket.emit("messageSeen", {
                    chat_id: chatId,
                    message_id: incomingMessage.id,
                });
                markChatAsRead({ chatId, messageId: incomingMessage.id }).unwrap().catch(() => {});
            }

            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Message",
                        id: `LATEST-${chatId}`,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ])
            );
        };

        const handleTyping = ({ chat_id, userId }) => {
            if (Number(chat_id) === Number(chatId) && userId !== currentUser?.phone_number) {
                setTypingUsers((prev) => new Set(prev).add(userId));
            }
        };

        const handleStopTyping = ({ chat_id, userId }) => {
            if (Number(chat_id) === Number(chatId)) {
                setTypingUsers((prev) => {
                    const next = new Set(prev);
                    next.delete(userId);
                    return next;
                });
            }
        };

        const handleMessageDelivered = ({ chat_id, message_id, status }) => {
            if (Number(chat_id) !== Number(chatId)) return;

            setRealtimeMessages((prev) => {
                const targetStatus = status || "DELIVERED";
                if (!message_id) {
                    return prev.map((msg) => (msg.status === "READ" ? msg : { ...msg, status: targetStatus }));
                }
                const exists = prev.some((msg) => Number(msg.id) === Number(message_id));
                if (exists) {
                    return prev.map((msg) => {
                        if (Number(msg.id) === Number(message_id)) {
                            if (msg.status === "READ") return msg;
                            return { ...msg, status: targetStatus };
                        }
                        return msg;
                    });
                } else {
                    return [...prev, { id: message_id, chat_id, status: targetStatus }];
                }
            });

            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ])
            );
        };

        const handleMessageSeen = ({ chat_id, message_id }) => {
            if (Number(chat_id) !== Number(chatId)) return;

            setRealtimeMessages((prev) =>
                prev.map((msg) => {
                    if (!message_id || Number(msg.id) === Number(message_id)) {
                        return { ...msg, status: "READ" };
                    }
                    return msg;
                })
            );

            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ])
            );
        };

        const handleMessageDeleted = ({ chat_id, message_id }) => {
            if (Number(chat_id) !== Number(chatId)) return;

            setRealtimeMessages((prev) =>
                prev.map((msg) => {
                    if (Number(msg.id) === Number(message_id)) {
                        return { ...msg, deleted_for_everyone: true, content: "" };
                    }
                    return msg;
                })
            );

            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Message",
                        id: `LATEST-${chatId}`,
                    },
                ])
            );
        };

        const handleMessageReaction = ({ chat_id, message_id, userId, emoji, action }) => {
            if (Number(chat_id) !== Number(chatId)) return;

            setRealtimeMessages((prev) =>
                prev.map((msg) => {
                    if (Number(msg.id) === Number(message_id)) {
                        const reactions = Array.isArray(msg.reactions) ? [...msg.reactions] : [];
                        const filtered = reactions.filter((r) => r.user_id !== userId);

                        if (action === "added" && emoji) {
                            filtered.push({ message_id, user_id: userId, emoji });
                        }

                        return { ...msg, reactions: filtered };
                    }
                    return msg;
                })
            );

            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                ])
            );
        };

        const handleMessagePinned = (payload) => {
            if (!payload || Number(payload.chatId) !== Number(chatId)) return;
            refetchPinnedMessages();
            dispatch(
                baseApi.util.invalidateTags([
                    { type: "PinnedMessages", id: `CHAT-${chatId}` },
                    { type: "Message", id: `CHAT-${chatId}` },
                ])
            );
        };

        const handleMessageUnpinned = (payload) => {
            if (!payload || Number(payload.chatId) !== Number(chatId)) return;
            refetchPinnedMessages();
            dispatch(
                baseApi.util.invalidateTags([
                    { type: "PinnedMessages", id: `CHAT-${chatId}` },
                    { type: "Message", id: `CHAT-${chatId}` },
                ])
            );
        };

        const handleMessageStarUpdated = ({ chat_id, message_id, userId, is_starred }) => {
            if (Number(chat_id) !== Number(chatId)) return;
            if (userId === currentUser?.phone_number) {
                setRealtimeMessages((prev) =>
                    prev.map((msg) => {
                        if (Number(msg.id) === Number(message_id)) {
                            return { ...msg, is_starred };
                        }
                        return msg;
                    })
                );
            }
        };

        const handleMessageBatchStarUpdated = ({ chat_id, message_ids, userId, is_starred, results }) => {
            if (Number(chat_id) !== Number(chatId)) return;
            if (userId === currentUser?.phone_number) {
                const idSet = new Set((message_ids || []).map(Number));
                const resultMap = new Map((results || []).map((r) => [Number(r.message_id), Boolean(r.is_starred)]));
                setRealtimeMessages((prev) =>
                    prev.map((msg) => {
                        if (idSet.has(Number(msg.id))) {
                            const starVal = resultMap.has(Number(msg.id))
                                ? resultMap.get(Number(msg.id))
                                : Boolean(is_starred);
                            return { ...msg, is_starred: starVal };
                        }
                        return msg;
                    })
                );
                refetchMessages();
            }
        };

        const handleLiveLocationUpdate = ({ chat_id, message_id, lat, lng, address, expires_at }) => {
            if (Number(chat_id) !== Number(chatId)) return;
            setLiveLocationUpdates((prev) => ({
                ...prev,
                [message_id]: { lat, lng, address, expires_at, stopped: false },
            }));
        };

        const handleLiveLocationStopped = ({ chat_id, message_id }) => {
            if (Number(chat_id) !== Number(chatId)) return;
            setLiveLocationUpdates((prev) => ({
                ...prev,
                [message_id]: { ...(prev[message_id] || {}), stopped: true },
            }));
        };

        const handleUpdateMessage = (updatedMsg) => {
            if (!updatedMsg) return;
            if (Number(updatedMsg.chat_id) !== Number(chatId)) return;

            setRealtimeMessages((prev) => {
                const exists = prev.some((m) => Number(m.id) === Number(updatedMsg.id));
                if (exists) {
                    return prev.map((m) => (Number(m.id) === Number(updatedMsg.id) ? updatedMsg : m));
                }
                return [...prev, updatedMsg];
            });

            refetchMessages();
            dispatch(
                baseApi.util.invalidateTags([
                    { type: "Message", id: `CHAT-${chatId}` },
                    { type: "Message", id: `LATEST-${chatId}` },
                    { type: "Chat", id: "LIST" },
                ])
            );
        };

        const handlePollUpdated = (data) => {
            if (!data) return;
            if (Number(data.chat_id) !== Number(chatId)) return;
            if (data.message) {
                handleUpdateMessage(data.message);
            }
        };

        const handleChatCleared = (data) => {
            if (Number(data?.chatId || data?.chat_id) === Number(chatId)) {
                setRealtimeMessages([]);
                refetchMessages();
            }
        };

        socket.on("receiveMessage", handleReceiveMessage);
        socket.on("updateMessage", handleUpdateMessage);
        socket.on("message_updated", handleUpdateMessage);
        socket.on("poll_updated", handlePollUpdated);
        socket.on("typing", handleTyping);
        socket.on("stopTyping", handleStopTyping);
        socket.on("messageDelivered", handleMessageDelivered);
        socket.on("messageSeen", handleMessageSeen);
        socket.on("messageDeleted", handleMessageDeleted);
        socket.on("messageReaction", handleMessageReaction);
        socket.on("messagePinned", handleMessagePinned);
        socket.on("messageUnpinned", handleMessageUnpinned);
        socket.on("messageStarUpdated", handleMessageStarUpdated);
        socket.on("messageBatchStarUpdated", handleMessageBatchStarUpdated);
        socket.on("liveLocationUpdate", handleLiveLocationUpdate);
        socket.on("liveLocationStopped", handleLiveLocationStopped);
        socket.on("chatCleared", handleChatCleared);
        socket.on("chatClearedForMe", handleChatCleared);

        return () => {
            socket.off("connect", joinRoom);
            socket.emit("leave", {
                chat_id: chatId,
            });
            socket.off("receiveMessage", handleReceiveMessage);
            socket.off("updateMessage", handleUpdateMessage);
            socket.off("message_updated", handleUpdateMessage);
            socket.off("poll_updated", handlePollUpdated);
            socket.off("typing", handleTyping);
            socket.off("stopTyping", handleStopTyping);
            socket.off("messageDelivered", handleMessageDelivered);
            socket.off("messageSeen", handleMessageSeen);
            socket.off("messageDeleted", handleMessageDeleted);
            socket.off("messageReaction", handleMessageReaction);
            socket.off("messagePinned", handleMessagePinned);
            socket.off("messageUnpinned", handleMessageUnpinned);
            socket.off("messageStarUpdated", handleMessageStarUpdated);
            socket.off("messageBatchStarUpdated", handleMessageBatchStarUpdated);
            socket.off("liveLocationUpdate", handleLiveLocationUpdate);
            socket.off("liveLocationStopped", handleLiveLocationStopped);
            socket.off("chatCleared", handleChatCleared);
            socket.off("chatClearedForMe", handleChatCleared);
        };
    }, [chatId, currentUser?.phone_number, dispatch, refetchPinnedMessages, refetchMessages]);


    // Merge REST messages with realtime messages & deduplicate by message.id and system action
    const combinedMessages = useMemo(() => {
        const history = Array.isArray(rawMessages) ? rawMessages : [];
        const map = new Map();

        history.forEach((msg) => {
            if (msg && msg.id && !hiddenMessageIds.has(Number(msg.id))) {
                map.set(Number(msg.id), msg);
            }
        });

        realtimeMessages.forEach((msg) => {
            if (msg && msg.id && !hiddenMessageIds.has(Number(msg.id))) {
                const existing = map.get(Number(msg.id));
                map.set(Number(msg.id), { ...existing, ...msg });
            }
        });

        const all = Array.from(map.values()).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

        // Deduplicate duplicate FRIEND_REQUEST_ACCEPTED system messages so it shows at most once
        let seenFriendReqSysMsg = false;
        return all.filter((msg) => {
            if (msg.type === "SYSTEM") {
                try {
                    const parsed = typeof msg.content === "string" ? JSON.parse(msg.content) : msg.content;
                    if (parsed?.action === "FRIEND_REQUEST_ACCEPTED") {
                        if (seenFriendReqSysMsg) return false;
                        seenFriendReqSysMsg = true;
                    }
                } catch (_) {}
            }
            return true;
        });
    }, [rawMessages, realtimeMessages, hiddenMessageIds]);

    const messagesToRender = useMemo(() => {
        if (!searchQuery.trim()) return combinedMessages;
        const q = searchQuery.toLowerCase().trim();
        return combinedMessages.filter((msg) =>
            String(msg.content || msg.text || "").toLowerCase().includes(q)
        );
    }, [combinedMessages, searchQuery]);

    const chatMessageAreaRef = useRef(null);
    const prevMessagesLen = useRef(0);
    const isFirstLoad = useRef(true);

    const scrollToBottom = useCallback((behavior = "auto") => {
        if (chatMessageAreaRef.current) {
            chatMessageAreaRef.current.scrollTo({
                top: chatMessageAreaRef.current.scrollHeight,
                behavior,
            });
        } else if (messageEndRef.current) {
            messageEndRef.current.scrollIntoView({ behavior });
        }
    }, []);

    // Reset first load flag when chat changes
    useEffect(() => {
        isFirstLoad.current = true;
        prevMessagesLen.current = 0;
    }, [chatId]);

    // Perform auto-scroll: instant on opening chat, smooth on new message
    useEffect(() => {
        if (combinedMessages.length > 0) {
            if (isFirstLoad.current) {
                isFirstLoad.current = false;
                scrollToBottom("auto");
                const timer1 = setTimeout(() => scrollToBottom("auto"), 30);
                const timer2 = setTimeout(() => scrollToBottom("auto"), 150);
                return () => {
                    clearTimeout(timer1);
                    clearTimeout(timer2);
                };
            } else if (combinedMessages.length > prevMessagesLen.current) {
                scrollToBottom("smooth");
            }
            prevMessagesLen.current = combinedMessages.length;
        }
    }, [combinedMessages.length, chatId, scrollToBottom]);





    const handleTyping = () => {
        const socket = getSocket();
        if (socket && socket.connected && chatId) {
            socket.emit("typing", { chat_id: chatId });
        }
    };


    const handleStopTyping = () => {
        const socket = getSocket();
        if (socket && socket.connected && chatId) {
            socket.emit("stopTyping", { chat_id: chatId });
        }
    };


    const handleSendMessage = async (content, replyToId, file) => {
        if (!chatId || (!content && !file)) {
            return false;
        }

        if (file) {
            try {
                await uploadMessage({
                    chatId,
                    file,
                    replyToId: replyToId || null,
                    content,
                }).unwrap();
                return true;
            } catch (err) {
                console.error("Failed to upload media message:", err);
                return false;
            }
        }

        const socket = getSocket();

        if (socket && socket.connected) {
            socket.emit("sendMessage", {
                chat_id: chatId,
                type: "TEXT",
                content,
                reply_to_id: replyToId || null,
                mentions: [],
            });
            return true;
        }

        try {
            await sendRestMessage({
                chatId,
                type: "TEXT",
                content,
                replyToId: replyToId || null,
            }).unwrap();
            return true;
        } catch (err) {
            console.error("Failed to send message via REST fallback:", err);
            return false;
        }
    };


    const handleDeleteMessage = (messageId, mode = "everyone") => {
        setSelectedMessageIds((prev) => {
            if (!prev.has(Number(messageId))) return prev;
            const next = new Set(prev);
            next.delete(Number(messageId));
            return next;
        });
        if (mode === "me") {
            setHiddenMessageIds((prev) => new Set(prev).add(Number(messageId)));
            setRealtimeMessages((prev) => prev.filter((m) => Number(m.id) !== Number(messageId)));
        } else {
            const socket = getSocket();
            if (socket && socket.connected) {
                socket.emit("deleteMessage", { message_id: messageId });
            }
        }
    };


    const handleReactMessage = (messageId, emoji) => {
        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("reactMessage", { message_id: messageId, emoji });
        }
    };


    const handleRemoveReaction = (messageId) => {
        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("removeReaction", { message_id: messageId });
        }
    };


    const [toggleStarMessageMutation] = useToggleStarMessageMutation();

    const handleToggleStarMessage = useCallback(
        async (messageId, requestedAction = null) => {
            const currentMsg = combinedMessages.find((m) => Number(m.id) === Number(messageId));
            const isCurrentlyStarred = Boolean(currentMsg?.is_starred);
            const willBeStarred = requestedAction ? requestedAction === "star" : !isCurrentlyStarred;
            const action = willBeStarred ? "star" : "unstar";

            // Optimistic update
            setRealtimeMessages((prev) =>
                prev.map((msg) => {
                    if (Number(msg.id) === Number(messageId)) {
                        return { ...msg, is_starred: willBeStarred };
                    }
                    return msg;
                })
            );

            const socket = getSocket();
            if (socket && socket.connected) {
                socket.emit("toggleStarMessage", { message_id: messageId, action });
            } else {
                try {
                    await toggleStarMessageMutation({ messageId, action, chatId }).unwrap();
                } catch (error) {
                    console.error("Star message error:", error);
                }
            }
        },
        [combinedMessages, toggleStarMessageMutation, chatId]
    );

    // ── MULTI-SELECT HANDLERS & BATCH OPERATIONS ───────────────────
    const eligibleMessages = useMemo(() => {
        return messagesToRender.filter((m) => m?.type !== "SYSTEM" && m?.message_type !== "SYSTEM");
    }, [messagesToRender]);

    const startMessageSelection = useCallback((messageId) => {
        if (messageId == null) return;
        const idNum = Number(messageId);
        const currentMsg = combinedMessages.find((m) => Number(m.id) === idNum);
        if (currentMsg && (currentMsg.type === "SYSTEM" || currentMsg.message_type === "SYSTEM")) return;

        setSelectedMessageIds((prev) => {
            const next = new Set(prev);
            next.add(idNum);
            return next;
        });
    }, [combinedMessages]);

    const toggleMessageSelection = useCallback((messageId) => {
        if (messageId == null) return;
        const idNum = Number(messageId);
        const currentMsg = combinedMessages.find((m) => Number(m.id) === idNum);
        if (currentMsg && (currentMsg.type === "SYSTEM" || currentMsg.message_type === "SYSTEM")) return;

        setSelectedMessageIds((prev) => {
            const next = new Set(prev);
            if (next.has(idNum)) {
                next.delete(idNum);
            } else {
                next.add(idNum);
            }
            return next;
        });
    }, [combinedMessages]);

    const clearMessageSelection = useCallback(() => {
        setSelectedMessageIds(new Set());
        setShowBatchDeleteModal(false);
    }, []);

    const handleStartSelection = startMessageSelection;
    const handleToggleSelect = toggleMessageSelection;
    const handleCancelSelection = clearMessageSelection;

    const handleSelectAllEligible = useCallback(() => {
        const eligibleIds = eligibleMessages.map((m) => Number(m.id));
        if (eligibleIds.length === 0) return;

        setSelectedMessageIds((prev) => {
            const allSelected = eligibleIds.every((id) => prev.has(id));
            if (allSelected) {
                return new Set();
            } else {
                return new Set(eligibleIds);
            }
        });
    }, [eligibleMessages]);

    const handleBatchStarToggle = useCallback(async () => {
        if (selectedMessageIds.size === 0) return;
        const eligibleSelected = combinedMessages.filter(
            (m) => selectedMessageIds.has(Number(m.id)) && !isMessageCallOrSystem(m) && !m.deleted_for_everyone
        );
        if (eligibleSelected.length === 0) {
            handleCancelSelection();
            return;
        }

        const eligibleIds = eligibleSelected.map((m) => Number(m.id));
        const allStarred = eligibleSelected.every((m) => Boolean(m.is_starred));
        const action = allStarred ? "unstar" : "star";
        const nextStarState = !allStarred;

        // Optimistic UI update only for eligible, non-deleted messages
        setRealtimeMessages((prev) =>
            prev.map((msg) => {
                if (selectedMessageIds.has(Number(msg.id)) && !isMessageCallOrSystem(msg) && !msg.deleted_for_everyone) {
                    return { ...msg, is_starred: nextStarState };
                }
                return msg;
            })
        );

        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("batchToggleStarMessages", {
                message_ids: eligibleIds,
                chat_id: chatId,
                action,
            });
        } else {
            try {
                await batchToggleStarMessagesMutation({
                    message_ids: eligibleIds,
                    chatId,
                    action,
                }).unwrap();
            } catch (err) {
                console.error("Batch star mutation failed:", err);
            }
        }

        handleCancelSelection();
    }, [selectedMessageIds, combinedMessages, chatId, batchToggleStarMessagesMutation, handleCancelSelection]);

    const handleBatchCopy = useCallback(() => {
        if (selectedMessageIds.size === 0) return;
        const selectedMsgsList = combinedMessages
            .filter(
                (m) =>
                    selectedMessageIds.has(Number(m.id)) &&
                    !isMessageCallOrSystem(m) &&
                    !m.deleted_for_everyone
            )
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

        const text = selectedMsgsList
            .map((m) => m.content || m.text || (m.media_url ? `[Attachment: ${m.media_url}]` : ""))
            .filter(Boolean)
            .join("\n");

        if (text) {
            navigator.clipboard.writeText(text);
        }
        handleCancelSelection();
    }, [selectedMessageIds, combinedMessages, handleCancelSelection]);

    const handleBatchDelete = useCallback((mode = "me") => {
        if (selectedMessageIds.size === 0) return;
        const ids = Array.from(selectedMessageIds);

        if (mode === "everyone") {
            const socket = getSocket();
            if (socket && socket.connected) {
                socket.emit("batchDeleteMessages", { message_ids: ids });
            } else {
                ids.forEach((id) => handleDeleteMessage(id, "everyone"));
            }
        } else {
            setHiddenMessageIds((prev) => {
                const next = new Set(prev);
                ids.forEach((id) => next.add(Number(id)));
                return next;
            });
            setRealtimeMessages((prev) => prev.filter((m) => !selectedMessageIds.has(Number(m.id))));
        }
        setShowBatchDeleteModal(false);
        handleCancelSelection();
    }, [selectedMessageIds, handleDeleteMessage, handleCancelSelection]);

    const selectedMsgs = useMemo(
        () => combinedMessages.filter((m) => selectedMessageIds.has(Number(m.id))),
        [combinedMessages, selectedMessageIds]
    );

    const starrableSelectedMsgs = useMemo(
        () => selectedMsgs.filter((m) => !m.deleted_for_everyone && !isMessageCallOrSystem(m)),
        [selectedMsgs]
    );
    const canBatchStar = starrableSelectedMsgs.length > 0;

    const copyableSelectedMsgs = useMemo(
        () =>
            selectedMsgs.filter(
                (m) =>
                    !m.deleted_for_everyone &&
                    !isMessageCallOrSystem(m) &&
                    (m.content || m.text || m.media_url)
            ),
        [selectedMsgs]
    );
    const canBatchCopy = copyableSelectedMsgs.length > 0;

    const areAllSelectedStarred = useMemo(
        () => starrableSelectedMsgs.length > 0 && starrableSelectedMsgs.every((m) => Boolean(m.is_starred)),
        [starrableSelectedMsgs]
    );

    const canDeleteForEveryone = useMemo(() => {
        if (selectedMsgs.length === 0) return false;
        // Cannot delete for everyone if ANY selected message is already deleted for everyone
        if (selectedMsgs.some((m) => m.deleted_for_everyone)) {
            return false;
        }
        if (currentUser?.system_role === "SYSTEM_ADMIN") return true;
        return selectedMsgs.every((m) => isOwnMessage(m, currentUser));
    }, [selectedMsgs, currentUser]);

    // ── LOCATION HANDLERS ─────────────────────────────────────────
    const activeLiveSessionRef = useRef(null); // { messageId, watchId, chatId }

    const accessToken = useSelector((state) => state.auth?.accessToken);

    const handleSendLocation = useCallback(async ({ lat, lng, address, label, accuracy }) => {
        if (!chatId) return;
        const content = JSON.stringify({
            type: "location",
            lat,
            lng,
            address,
            label,
            accuracy,
        });
        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("sendMessage", {
                chat_id: chatId,
                type: "LOCATION",
                content,
                location_latitude: lat,
                location_longitude: lng,
                location_address: address,
                location_label: label,
                location_accuracy: accuracy,
                reply_to_id: null,
                mentions: [],
            });
        } else {
            // Fallback to REST endpoint
            try {
                await fetch(`${API_URL}/api/messages/location`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                    },
                    body: JSON.stringify({
                        chat_id: chatId,
                        latitude: lat,
                        longitude: lng,
                        accuracy,
                        address,
                        label,
                    }),
                });
            } catch (err) {
                console.error("Failed to send location via REST:", err);
            }
        }
    }, [chatId, accessToken]);

    const handleShareLiveLocation = useCallback(({ lat, lng, address, label, accuracy, duration_seconds }) => {
        if (!chatId) return;
        const socket = getSocket();
        if (!socket || !socket.connected) return;

        // Emit startLiveLocation — backend creates the message
        socket.emit("startLiveLocation", {
            chat_id: chatId,
            lat,
            lng,
            address,
            label,
            accuracy,
            duration_seconds,
        });

        // Listen for confirmation then start watchPosition
        socket.once("liveLocationStarted", ({ message_id, expires_at }) => {
            // Stop any existing watch
            if (activeLiveSessionRef.current?.watchId != null) {
                navigator.geolocation.clearWatch(activeLiveSessionRef.current.watchId);
            }

            const watchId = navigator.geolocation.watchPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    const s = getSocket();
                    if (s && s.connected) {
                        s.emit("updateLiveLocation", {
                            chat_id: chatId,
                            message_id,
                            lat: latitude,
                            lng: longitude,
                        });
                    }
                },
                (err) => console.warn("Live location watch error:", err),
                { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
            );

            activeLiveSessionRef.current = { messageId: message_id, watchId, chatId };

            // Auto-stop watch after duration
            const ms = duration_seconds * 1000;
            setTimeout(() => {
                navigator.geolocation.clearWatch(watchId);
                if (activeLiveSessionRef.current?.messageId === message_id) {
                    activeLiveSessionRef.current = null;
                }
            }, ms);
        });
    }, [chatId]);

    const handleStopLiveLocation = useCallback((messageId) => {
        if (!chatId) return;
        if (activeLiveSessionRef.current?.watchId != null) {
            navigator.geolocation.clearWatch(activeLiveSessionRef.current.watchId);
            activeLiveSessionRef.current = null;
        }
        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("stopLiveLocation", { chat_id: chatId, message_id: messageId });
        }
    }, [chatId]);

    const handleSendPoll = useCallback(async ({ question, options, allow_multiple }) => {
        if (!chatId) return;
        try {
            const res = await fetch(`${API_URL}/api/messages/poll`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                },
                body: JSON.stringify({
                    chat_id: chatId,
                    question,
                    options,
                    allow_multiple,
                    reply_to_id: replyingTo?.id || null,
                }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to create poll");
            }

            const data = await res.json();
            if (data?.data) {
                setRealtimeMessages((prev) => {
                    const exists = prev.some((m) => Number(m.id) === Number(data.data.id));
                    if (exists) return prev;
                    return [...prev, data.data];
                });
            }
            setReplyingTo(null);
        } catch (err) {
            console.error("Failed to create poll:", err);
            throw err;
        }
    }, [chatId, accessToken, replyingTo]);


    const groupMetadata =
        getGroupMetadata(
            chat,
            currentUser
                ?.phone_number
        );


    const { data: contactsData } = useGetContactsQuery();
    const contactsMap = contactsData?.contactMap || {};

    const displayData =
        getChatDisplayData(
            chat,
            currentUser,
            contactsMap
        );

    const otherParticipant = displayData?.otherParticipant;
    const otherPhone = otherParticipant?.phone_number;

    // Real-time presence from Redux presence slice
    const realtimePresence = useSelector((state) => (otherPhone ? state.presence?.byPhone?.[otherPhone] : null));

    // Current online status (realtime state takes precedence if defined)
    const isOtherOnline = realtimePresence !== undefined && realtimePresence !== null
        ? realtimePresence.is_online
        : Boolean(otherParticipant?.is_online);

    // Current last seen timestamp
    const otherLastSeen = realtimePresence?.last_seen !== undefined && realtimePresence?.last_seen !== null
        ? realtimePresence.last_seen
        : otherParticipant?.last_seen;

    // Fetch friend requests to check friendship status if not already on participant
    const { data: friendRequests = [] } = useGetFriendRequestsQuery(
        { type: "all" },
        { skip: !otherPhone || displayData.isGroup || displayData.isSelf }
    );

    const isFriend = useMemo(() => {
        if (!otherPhone || displayData.isGroup || displayData.isSelf) return false;
        if (otherParticipant?.is_friend !== undefined) {
            return Boolean(otherParticipant.is_friend);
        }
        if (!currentUser?.phone_number) return false;
        const { state } = getFriendshipState({
            requests: friendRequests,
            currentUserPhone: currentUser.phone_number,
            otherUserPhone: otherPhone,
        });
        return state === FRIENDSHIP_STATE.FRIENDS;
    }, [otherParticipant?.is_friend, friendRequests, currentUser?.phone_number, otherPhone, displayData.isGroup, displayData.isSelf]);

    const typingText = getTypingText(
        Array.from(typingUsers),
        chat,
        currentUser
    );

    // Live ticker to automatically update relative last seen (e.g. from "just now" to "today at ...")
    const [timeTick, setTimeTick] = useState(0);
    useEffect(() => {
        if (isOtherOnline || !otherLastSeen || !isFriend) return;
        const interval = setInterval(() => {
            setTimeTick((t) => t + 1);
        }, 10000); // Ticks every 10 seconds to transition time smoothly
        return () => clearInterval(interval);
    }, [isOtherOnline, otherLastSeen, isFriend]);

    // Subtitle logic: Friends show last seen when offline; non-friends only show online when active
    const headerSubtitle = useMemo(() => {
        if (typingText) return typingText;
        if (displayData.isGroup) {
            return `${chat?.participants?.length || 0} members`;
        }
        if (displayData.isSelf) {
            return "Message yourself";
        }
        // Direct 1-on-1 chat:
        if (isOtherOnline) {
            return "online";
        }
        // If offline: only show last seen if friend!
        if (isFriend && otherLastSeen) {
            return formatLastSeen(otherLastSeen);
        }
        // If not friend: do not show last seen
        return "";
    }, [typingText, displayData.isGroup, displayData.isSelf, chat?.participants?.length, isOtherOnline, isFriend, otherLastSeen, timeTick]);


    const errorMessage =
        getApiErrorMessage(
            chatError || messagesError,
            "Unable to load chat."
        );

    const isNotFound = chatError?.status === 404 || (!isChatLoading && !chat && !isChatError);
    const isForbidden = chatError?.status === 403;

    if (isNotFound) {
        return (
            <div className="chat-window-state" role="alert">
                <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
                <h3 style={{ margin: "0 0 8px", fontSize: 18, color: "#1e293b", fontWeight: 600 }}>Conversation Not Found</h3>
                <p style={{ margin: "0 0 16px", color: "#64748b", fontSize: 14 }}>This conversation does not exist or may have been deleted.</p>
                <button
                    type="button"
                    onClick={() => (onBack ? onBack() : navigate("/chats"))}
                    style={{ padding: "8px 20px", background: "#00a884", color: "#ffffff", border: "none", borderRadius: 20, cursor: "pointer", fontWeight: 600 }}
                >
                    Back to Conversations
                </button>
            </div>
        );
    }

    if (isForbidden) {
        return (
            <div className="chat-window-state" role="alert">
                <div style={{ fontSize: 40, marginBottom: 12 }}>🔒</div>
                <h3 style={{ margin: "0 0 8px", fontSize: 18, color: "#1e293b", fontWeight: 600 }}>Access Denied</h3>
                <p style={{ margin: "0 0 16px", color: "#64748b", fontSize: 14 }}>You are not a participant in this conversation.</p>
                <button
                    type="button"
                    onClick={() => (onBack ? onBack() : navigate("/chats"))}
                    style={{ padding: "8px 20px", background: "#00a884", color: "#ffffff", border: "none", borderRadius: 20, cursor: "pointer", fontWeight: 600 }}
                >
                    Back to Conversations
                </button>
            </div>
        );
    }

    if (isChatError || isMessagesError) {
        return (
            <div
                className="chat-window-state"
                role="alert"
            >
                <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
                <p style={{ margin: "0 0 16px", color: "#dc2626", fontSize: 14 }}>{errorMessage}</p>

                <div style={{ display: "flex", gap: 10 }}>
                    <button
                        type="button"
                        onClick={() => {
                            refetchChat();
                            refetchMessages();
                        }}
                        style={{ padding: "8px 20px", background: "#00a884", color: "#ffffff", border: "none", borderRadius: 20, cursor: "pointer", fontWeight: 600 }}
                    >
                        Try Again
                    </button>
                    <button
                        type="button"
                        onClick={() => (onBack ? onBack() : navigate("/chats"))}
                        style={{ padding: "8px 20px", background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: 20, cursor: "pointer", fontWeight: 600 }}
                    >
                        Back to Conversations
                    </button>
                </div>
            </div>
        );
    }

    if (isChatLoading && !chat) {
        return (
            <div className="chat-window-state">
                <div style={{
                    width: 36,
                    height: 36,
                    border: "3px solid #e2e8f0",
                    borderTopColor: "#00a884",
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                    marginBottom: 16,
                }} />
                <p style={{ color: "#64748b", fontSize: 14, margin: "0 0 16px" }}>Loading conversation...</p>
                <button
                    type="button"
                    onClick={() => (onBack ? onBack() : navigate("/chats"))}
                    style={{ padding: "6px 16px", background: "transparent", color: "#64748b", border: "1px solid #cbd5e1", borderRadius: 16, cursor: "pointer", fontSize: 12 }}
                >
                    Cancel
                </button>
            </div>
        );
    }


    const handleJumpToPinnedMessage = (msgId) => {
        if (!msgId) return;
        const targetElement = document.getElementById(`message-${msgId}`);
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

    return (
        <div className="chat-window-container">
            <section className="chat-window">

                {isSelectionMode ? (
                    <header className="chat-window-header chat-selection-header">
                        <div className="chat-selection-left">
                            <button
                                type="button"
                                className="chat-header-btn chat-selection-close-btn"
                                onClick={handleCancelSelection}
                                aria-label="Cancel selection"
                                title="Cancel selection"
                            >
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="19" y1="12" x2="5" y2="12" />
                                    <polyline points="12 19 5 12 12 5" />
                                </svg>
                            </button>
                            <span className="chat-selection-count">
                                {selectedMessageIds.size}
                            </span>
                        </div>

                        <div className="chat-selection-actions">
                            {/* Reply Action: only when exactly 1 message is selected */}
                            {selectedMsgs.length === 1 && !selectedMsgs[0]?.deleted_for_everyone && selectedMsgs[0]?.type !== "SYSTEM" && selectedMsgs[0]?.message_type !== "SYSTEM" && (
                                <button
                                    type="button"
                                    className="chat-header-btn"
                                    onClick={() => {
                                        setReplyingTo(selectedMsgs[0]);
                                        handleCancelSelection();
                                    }}
                                    title="Reply"
                                    aria-label="Reply"
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 14L4 9l5-5"/>
                                        <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>
                                    </svg>
                                </button>
                            )}

                            {/* Star / Unstar Action */}
                            <button
                                type="button"
                                className="chat-header-btn"
                                onClick={handleBatchStarToggle}
                                disabled={selectedMessageIds.size === 0 || !canBatchStar}
                                title={
                                    !canBatchStar
                                        ? "Deleted messages cannot be starred"
                                        : areAllSelectedStarred
                                        ? "Unstar selected"
                                        : "Star selected"
                                }
                                aria-label={areAllSelectedStarred ? "Unstar selected" : "Star selected"}
                            >
                                {areAllSelectedStarred ? (
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="#f59e0b" stroke="#f59e0b" strokeWidth="1.5">
                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                    </svg>
                                ) : (
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                    </svg>
                                )}
                            </button>

                            {/* Delete Action */}
                            <button
                                type="button"
                                className="chat-header-btn danger-action"
                                onClick={() => setShowBatchDeleteModal(true)}
                                disabled={selectedMessageIds.size === 0}
                                title="Delete selected"
                                aria-label="Delete selected"
                            >
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                            </button>

                            {/* Forward Action */}
                            <button
                                type="button"
                                className="chat-header-btn"
                                onClick={() => setShowForwardModal(true)}
                                disabled={selectedMessageIds.size === 0 || selectedMsgs.some((m) => m.deleted_for_everyone)}
                                title="Forward selected"
                                aria-label="Forward selected"
                            >
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M15 10l5 5-5 5"/>
                                    <path d="M20 15H9.5A5.5 5.5 0 0 1 4 9.5v0A5.5 5.5 0 0 1 9.5 4H13"/>
                                </svg>
                            </button>

                            {/* 3-Dots More Menu */}
                            <div className="chat-header-menu-container" ref={selectionMoreMenuRef}>
                                <button
                                    type="button"
                                    className="chat-header-btn"
                                    onClick={() => setShowSelectionMoreMenu((prev) => !prev)}
                                    title="More options"
                                    aria-label="More options"
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <circle cx="12" cy="5" r="2" />
                                        <circle cx="12" cy="12" r="2" />
                                        <circle cx="12" cy="19" r="2" />
                                    </svg>
                                </button>

                                {showSelectionMoreMenu && (
                                    <div className="header-more-dropdown wa-selection-more-menu" onClick={(e) => e.stopPropagation()}>
                                        {selectedMsgs.length === 1 && selectedMsgs[0]?.type !== "SYSTEM" && selectedMsgs[0]?.message_type !== "SYSTEM" && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item"
                                                onClick={() => {
                                                    setInfoModalMessage(selectedMsgs[0]);
                                                    setShowSelectionMoreMenu(false);
                                                }}
                                            >
                                                <span className="dropdown-icon">ℹ️</span>
                                                <span>Message info</span>
                                            </button>
                                        )}

                                        {canBatchCopy && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item"
                                                onClick={() => {
                                                    handleBatchCopy();
                                                    setShowSelectionMoreMenu(false);
                                                    showChatToast("Copied to clipboard");
                                                }}
                                            >
                                                <span className="dropdown-icon">📋</span>
                                                <span>Copy</span>
                                            </button>
                                        )}

                                        {eligibleMessages.length > 0 && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item"
                                                onClick={() => {
                                                    setShowSelectionMoreMenu(false);
                                                    handleSelectAllEligible();
                                                }}
                                            >
                                                <span className="dropdown-icon">☑️</span>
                                                <span>{selectedMessageIds.size === eligibleMessages.length ? "Deselect all" : "Select all"}</span>
                                            </button>
                                        )}

                                        {selectedMsgs.length === 1 && !selectedMsgs[0]?.deleted_for_everyone && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item"
                                                onClick={async () => {
                                                    setShowSelectionMoreMenu(false);
                                                    const targetMsg = selectedMsgs[0];
                                                    if (targetMsg.is_pinned) {
                                                        try {
                                                            await unpinMessage({ chatId, messageId: targetMsg.id }).unwrap();
                                                            showChatToast("Unpinned message");
                                                            handleCancelSelection();
                                                        } catch (err) {
                                                            showChatToast("Could not unpin message");
                                                        }
                                                    } else {
                                                        setPinModalMessage(targetMsg);
                                                    }
                                                }}
                                            >
                                                <span className="dropdown-icon">📌</span>
                                                <span>{selectedMsgs[0]?.is_pinned ? "Unpin message" : "Pin message"}</span>
                                            </button>
                                        )}

                                        {selectedMsgs.length === 1 && !isOwnMessage(selectedMsgs[0], currentUser) && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item danger"
                                                onClick={() => {
                                                    setShowSelectionMoreMenu(false);
                                                    handleReportMessage(selectedMsgs[0]);
                                                }}
                                            >
                                                <span className="dropdown-icon">🚩</span>
                                                <span>Report message</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </header>
                ) : (
                    <header className="chat-window-header">
                        <button
                            type="button"
                            className="chat-mobile-back-button"
                            onClick={onBack}
                            aria-label="Back to conversations"
                        >
                            ←
                        </button>

                        {showSearch ? (
                            <div className="chat-header-search-wrap" ref={searchWrapRef}>
                                <input
                                    ref={searchInputRef}
                                    id="chat-header-messages-search-input"
                                    name="searchMessages"
                                    type="text"
                                    className="chat-header-search-input"
                                    placeholder="Search messages..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    autoFocus
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    className="chat-header-search-clear"
                                    onClick={() => {
                                        setShowSearch(false);
                                        setSearchQuery("");
                                    }}
                                    title="Close search"
                                    aria-label="Close search"
                                >
                                    ✕
                                </button>
                            </div>
                        ) : (
                            <div
                                className={
                                    chat?.chat_type === "GROUP" || displayData?.otherParticipant?.phone_number
                                        ? "chat-window-header-content clickable"
                                        : "chat-window-header-content"
                                }
                                onClick={() => {
                                    if (chat?.chat_type === "GROUP") {
                                        setIsGroupDetailsOpen(
                                            (prev) => !prev
                                        );
                                    } else if (displayData?.otherParticipant?.phone_number) {
                                        navigate(`/users/${encodeURIComponent(displayData.otherParticipant.phone_number)}`);
                                    }
                                }}
                            >
                                <div className="chat-window-avatar">
                                    {displayData.avatar ? (
                                        <img
                                            src={displayData.avatar}
                                            alt=""
                                            crossOrigin="anonymous"
                                            referrerPolicy="no-referrer"
                                        />
                                    ) : (
                                        <span>
                                            {displayData.isGroup
                                                ? getGroupInitial(displayData.title)
                                                : displayData.title
                                                      .trim()
                                                      .charAt(0)
                                                      .toUpperCase() || "C"}
                                        </span>
                                    )}
                                    {!displayData.isGroup && !displayData.isSelf && isOtherOnline && (
                                        <span className="chat-header-avatar-online-dot" title="Online" />
                                    )}
                                </div>

                                <div className="chat-window-header-info">
                                    <h2>{displayData.title}</h2>
                                    {headerSubtitle && (
                                        <p className={`chat-header-subtitle ${typingText ? "typing" : isOtherOnline && !displayData.isGroup && !displayData.isSelf ? "online" : ""}`}>
                                            {headerSubtitle}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="chat-window-header-actions">
                            {/* 1. CALL COMBO BUTTON (Video Icon + Down Arrow) - Hidden for self chats */}
                            {!(
                                chat?.is_self ||
                                (chat?.participants?.length === 1 && chat?.participants[0]?.phone_number === currentUser?.phone_number) ||
                                (displayData?.otherParticipant?.phone_number === currentUser?.phone_number)
                            ) && (
                                <div className="call-menu-container" ref={callMenuRef}>
                                    <button
                                        type="button"
                                        className="chat-header-btn call-combo-btn"
                                        disabled={callInProgress || groupCallInProgress}
                                        onClick={() => setShowCallMenu((prev) => !prev)}
                                        aria-label="Call Options"
                                        title={
                                            callInProgress || groupCallInProgress
                                                ? "Call in progress"
                                                : "Start Audio or Video Call"
                                        }
                                    >
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                            <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                                        </svg>
                                        <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" className="call-arrow-icon">
                                            <path d="M7 10l5 5 5-5z" />
                                        </svg>
                                    </button>

                                    {showCallMenu && (
                                        <div className="call-menu-dropdown">
                                            <button
                                                type="button"
                                                className="call-menu-item"
                                                onClick={() => {
                                                    setShowCallMenu(false);
                                                    if (chat?.chat_type === "GROUP") {
                                                        startOrJoinGroupCall({ chatId: chat.id, video: false });
                                                    } else {
                                                        const targetRecipient =
                                                            displayData?.otherParticipant ||
                                                            chat?.participants?.find((p) => p.phone_number !== currentUser?.phone_number) ||
                                                            chat?.otherParticipant;
                                                        if (targetRecipient) {
                                                            startAudioCall({
                                                                chat,
                                                                recipient: targetRecipient,
                                                            });
                                                        } else {
                                                            console.error("No valid call recipient found in chat", chat);
                                                        }
                                                    }
                                                }}
                                            >
                                                <div className="call-menu-icon voice">
                                                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                                        <path d="M6.62 10.79a15.053 15.053 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.11-.21c1.12.45 2.33.69 3.58.69a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.5 21 3 13.5 3 3.5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.24 2.46.69 3.57a1 1 0 0 1-.21 1.11l-2.37 2.61z" />
                                                    </svg>
                                                </div>
                                                <div className="call-menu-text">
                                                    <span className="title">Voice call</span>
                                                    <span className="subtitle">Start audio call</span>
                                                </div>
                                            </button>

                                            <button
                                                type="button"
                                                className="call-menu-item"
                                                onClick={() => {
                                                    setShowCallMenu(false);
                                                    if (chat?.chat_type === "GROUP") {
                                                        startOrJoinGroupCall({ chatId: chat.id, video: true });
                                                    } else {
                                                        const targetRecipient =
                                                            displayData?.otherParticipant ||
                                                            chat?.participants?.find((p) => p.phone_number !== currentUser?.phone_number) ||
                                                            chat?.otherParticipant;
                                                        if (targetRecipient) {
                                                            startVideoCall({
                                                                chat,
                                                                recipient: targetRecipient,
                                                            });
                                                        } else {
                                                            console.error("No valid call recipient found in chat", chat);
                                                        }
                                                    }
                                                }}
                                            >
                                                <div className="call-menu-icon video">
                                                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                                        <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                                                    </svg>
                                                </div>
                                                <div className="call-menu-text">
                                                    <span className="title">Video call</span>
                                                    <span className="subtitle">Start video call</span>
                                                </div>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* 2. SEARCH ICON / SEARCH BAR TOGGLE */}
                            <button
                                ref={searchBtnRef}
                                type="button"
                                className={`chat-header-btn ${showSearch ? "active" : ""}`}
                                onClick={() => {
                                    setShowSearch((prev) => !prev);
                                    if (showSearch) setSearchQuery("");
                                }}
                                aria-label="Search Messages"
                                title="Search in conversation"
                            >
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
                                </svg>
                            </button>

                            {/* 3. THREE-DOTS MENU (MORE OPTIONS) */}
                            <div className="header-more-menu-container" ref={moreMenuRef}>
                                <button
                                    type="button"
                                    className="chat-header-btn"
                                    onClick={() => setShowMoreMenu((prev) => !prev)}
                                    aria-label="More options"
                                    title="More options"
                                >
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                                    </svg>
                                </button>

                                {showMoreMenu && (
                                    <div className="header-more-dropdown">
                                        <button
                                            type="button"
                                            className="header-dropdown-item"
                                            onClick={() => {
                                                setShowMoreMenu(false);
                                                dispatch(openWhiteboard(chat.id));
                                            }}
                                        >
                                            <span className="dropdown-icon">🎨</span>
                                            <span>Collaborative Whiteboard</span>
                                        </button>

                                        <button
                                            type="button"
                                            className="header-dropdown-item"
                                            onClick={() => {
                                                setShowMoreMenu(false);
                                                if (chat?.chat_type === "GROUP") {
                                                    setIsGroupDetailsOpen(true);
                                                } else if (displayData?.otherParticipant?.phone_number) {
                                                    navigate(`/users/${encodeURIComponent(displayData.otherParticipant.phone_number)}`);
                                                }
                                            }}
                                        >
                                            <span className="dropdown-icon">👤</span>
                                            <span>{chat?.chat_type === "GROUP" ? "Group Info" : "View Profile"}</span>
                                        </button>


                                        {chat?.chat_type !== "GROUP" && displayData?.otherParticipant && (
                                            <button
                                                type="button"
                                                className="header-dropdown-item danger"
                                                onClick={() => {
                                                    setShowMoreMenu(false);
                                                    handleReportUser(displayData.otherParticipant);
                                                }}
                                            >
                                                <span className="dropdown-icon">🚩</span>
                                                <span>Report User</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </header>
                )}

                {/* Modern Responsive Pinned Message Bar */}
                {pinnedMessages && pinnedMessages.length > 0 && (
                    <PinnedMessageBar
                        pinnedMessages={pinnedMessages}
                        currentUser={currentUser}
                        chat={chat}
                        groupMetadata={groupMetadata}
                        onJumpToMessage={handleJumpToPinnedMessage}
                        onUnpinMessage={handleUnpinPinnedMessage}
                    />
                )}

                <div className="chat-message-area" ref={chatMessageAreaRef}>

                    {messagesToRender.length === 0 ? (
                        <div className="chat-message-empty">
                            {searchQuery ? "No matching messages found." : "No messages yet. Send a message to start the conversation!"}
                        </div>
                    ) : (
                        <div className="chat-messages-list">
                            {messagesToRender.map((message) => (
                                <div
                                    key={message.id}
                                    id={`message-${message.id}`}
                                    className="wa-message-item-wrapper"
                                >
                                    <MessageBubble
                                        message={message}
                                        chatId={chat?.id}
                                        chat={chat}
                                        recipient={displayData?.otherParticipant}
                                        currentUserPhone={currentUser?.phone_number}
                                        currentUser={currentUser}
                                        isGroup={chat?.chat_type === "GROUP"}
                                        onReply={(msg) => setReplyingTo(msg)}
                                        onDelete={handleDeleteMessage}
                                        onReact={handleReactMessage}
                                        onRemoveReaction={handleRemoveReaction}
                                        onReport={handleReportMessage}
                                        onToggleStar={handleToggleStarMessage}
                                        liveLocationUpdates={liveLocationUpdates}
                                        onStopLiveLocation={handleStopLiveLocation}
                                        isSelectionMode={isSelectionMode}
                                        isSelected={selectedMessageIds.has(Number(message.id))}
                                        selectedCount={selectedMessageIds.size}
                                        isMoreMenuOpen={showSelectionMoreMenu}
                                        onToggleSelect={handleToggleSelect}
                                        onStartSelection={handleStartSelection}
                                        onCancelSelection={handleCancelSelection}
                                    />
                                </div>
                            ))}
                            <div ref={messageEndRef} />
                        </div>
                    )}
                </div>

                {typingUsers && typingUsers.size > 0 && (
                    <div className="chat-typing-bar">
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                        <span className="typing-bar-text">{typingText || "typing..."}</span>
                    </div>
                )}

                <footer className="chat-composer-area">
                    {chat?.chat_type === "GROUP" && groupMetadata && !groupMetadata.isCurrentUserMember ? (
                        <div className="wa-removed-banner">
                            You can't send messages to this group because you're no longer a participant.
                        </div>
                    ) : (
                        <MessageComposer
                            onSend={handleSendMessage}
                            onTyping={handleTyping}
                            onStopTyping={handleStopTyping}
                            replyingTo={replyingTo}
                            onCancelReply={() => setReplyingTo(null)}
                            disabled={isSendingRest || isUploading}
                            onSendLocation={handleSendLocation}
                            onShareLiveLocation={handleShareLiveLocation}
                            isGroup={chat?.chat_type === "GROUP"}
                            onSendPoll={handleSendPoll}
                        />
                    )}
                </footer>

            </section>

            {/* Batch Delete Confirmation Dialog Modal */}
            {showBatchDeleteModal && (
                <div className="whatsapp-delete-modal-backdrop" onClick={() => setShowBatchDeleteModal(false)}>
                    <div className="whatsapp-delete-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="whatsapp-delete-modal-header">
                            <h3>Delete {selectedMessageIds.size} {selectedMessageIds.size === 1 ? "message" : "messages"}?</h3>
                        </div>
                        <div className="whatsapp-delete-modal-body">
                            <p>Select how you want to delete {selectedMessageIds.size === 1 ? "this message" : "these messages"}:</p>
                            <div className="whatsapp-delete-actions">
                                {canDeleteForEveryone && (
                                    <button
                                        type="button"
                                        className="whatsapp-delete-btn danger"
                                        onClick={() => handleBatchDelete("everyone")}
                                    >
                                        Delete for everyone
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="whatsapp-delete-btn secondary"
                                    onClick={() => handleBatchDelete("me")}
                                >
                                    Delete for me
                                </button>
                                <button
                                    type="button"
                                    className="whatsapp-delete-btn cancel"
                                    onClick={() => setShowBatchDeleteModal(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* WhatsApp Forward Modal */}
            <ForwardMessageModal
                open={showForwardModal}
                onClose={() => setShowForwardModal(false)}
                messages={selectedMsgs}
                onSuccess={(msg) => {
                    showChatToast(msg);
                    handleCancelSelection();
                }}
            />

            {/* WhatsApp Message Info Modal */}
            <MessageInfoModal
                open={Boolean(infoModalMessage)}
                onClose={() => setInfoModalMessage(null)}
                message={infoModalMessage}
                currentUser={currentUser}
            />

            {/* WhatsApp Pin Duration Selection Modal */}
            <PinMessageModal
                open={Boolean(pinModalMessage)}
                onClose={() => setPinModalMessage(null)}
                message={pinModalMessage}
                chatId={chat?.id}
                onSuccess={(msg) => {
                    showChatToast(msg);
                    handleCancelSelection();
                }}
            />

            {/* Action Toast Alert */}
            {chatToastMessage && (
                <div className="whatsapp-bubble-toast">
                    {chatToastMessage}
                </div>
            )}

            {isGroupDetailsOpen && chat?.chat_type === "GROUP" && (
                <GroupDetailsPanel
                    chat={chat}
                    currentUser={currentUser}
                    onClose={() =>
                        setIsGroupDetailsOpen(false)
                    }
                />
            )}

            <ReportModal
                isOpen={reportModalState.isOpen}
                onClose={() =>
                    setReportModalState({
                        isOpen: false,
                        target: null,
                    })
                }
                target={reportModalState.target}
            />

            {isWhiteboardOpen && String(whiteboardChatId) === String(chat?.id) && (
                <WhiteboardPanel />
            )}
        </div>
    );
}


export default ChatWindow;
