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
    useMarkChatAsReadMutation,
} from "../../api/chatApi";

import {
    useGetMessagesQuery,
    useSendMessageMutation,
    useUploadMessageMutation,
} from "../../api/messageApi";

import { useGetContactsQuery } from "../../api/contactApi";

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
} from "../../utils/chatHelpers";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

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
        if (showCallMenu || showMoreMenu || showSearch) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showCallMenu, showMoreMenu, showSearch]);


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
        currentData: rawMessages,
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

        socket.emit("join", {
            chat_id: chatId,
        });

        // Emit initial messageSeen when joining room
        socket.emit("messageSeen", {
            chat_id: chatId,
        });
        markChatAsRead({ chatId }).unwrap().catch(() => {});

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

        socket.on("receiveMessage", handleReceiveMessage);
        socket.on("updateMessage", handleUpdateMessage);
        socket.on("typing", handleTyping);
        socket.on("stopTyping", handleStopTyping);
        socket.on("messageDelivered", handleMessageDelivered);
        socket.on("messageSeen", handleMessageSeen);
        socket.on("messageDeleted", handleMessageDeleted);
        socket.on("messageReaction", handleMessageReaction);
        socket.on("messagePinned", handleMessagePinned);
        socket.on("messageUnpinned", handleMessageUnpinned);
        socket.on("messageStarUpdated", handleMessageStarUpdated);
        socket.on("liveLocationUpdate", handleLiveLocationUpdate);
        socket.on("liveLocationStopped", handleLiveLocationStopped);

        return () => {
            socket.off("receiveMessage", handleReceiveMessage);
            socket.off("updateMessage", handleUpdateMessage);
            socket.off("typing", handleTyping);
            socket.off("stopTyping", handleStopTyping);
            socket.off("messageDelivered", handleMessageDelivered);
            socket.off("messageSeen", handleMessageSeen);
            socket.off("messageDeleted", handleMessageDeleted);
            socket.off("messageReaction", handleMessageReaction);
            socket.off("messagePinned", handleMessagePinned);
            socket.off("messageUnpinned", handleMessageUnpinned);
            socket.off("messageStarUpdated", handleMessageStarUpdated);
            socket.off("liveLocationUpdate", handleLiveLocationUpdate);
            socket.off("liveLocationStopped", handleLiveLocationStopped);
        };
    }, [chatId, currentUser?.phone_number, dispatch, refetchPinnedMessages]);


    // Merge REST messages with realtime messages & deduplicate by message.id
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

        const all = Array.from(map.values());
        return all.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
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
        async (messageId) => {
            try {
                setRealtimeMessages((prev) =>
                    prev.map((msg) => {
                        if (Number(msg.id) === Number(messageId)) {
                            return { ...msg, is_starred: !msg.is_starred };
                        }
                        return msg;
                    })
                );

                const socket = getSocket();
                if (socket && socket.connected) {
                    socket.emit("toggleStarMessage", { message_id: messageId });
                }

                await toggleStarMessageMutation({ messageId }).unwrap();
            } catch (error) {
                console.error("Star message error:", error);
            }
        },
        [toggleStarMessageMutation]
    );

    // ── LOCATION HANDLERS ─────────────────────────────────────────
    const activeLiveSessionRef = useRef(null); // { messageId, watchId, chatId }

    const handleSendLocation = useCallback(({ lat, lng, address }) => {
        if (!chatId) return;
        const content = JSON.stringify({ type: "location", lat, lng, address });
        const socket = getSocket();
        if (socket && socket.connected) {
            socket.emit("sendMessage", {
                chat_id: chatId,
                type: "TEXT",
                content,
                reply_to_id: null,
                mentions: [],
            });
        }
    }, [chatId]);

    const handleShareLiveLocation = useCallback(({ lat, lng, address, duration_seconds }) => {
        if (!chatId) return;
        const socket = getSocket();
        if (!socket || !socket.connected) return;

        // Emit startLiveLocation — backend creates the message
        socket.emit("startLiveLocation", {
            chat_id: chatId,
            lat,
            lng,
            address,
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


    const typingText = getTypingText(
        Array.from(typingUsers),
        chat,
        currentUser
    );


    const errorMessage =
        getApiErrorMessage(
            chatError || messagesError,
            "Unable to load chat."
        );


    const isLoading =
        isChatLoading ||
        isMessagesLoading;


    const isError =
        isChatError ||
        isMessagesError;


    if (isLoading) {
        return (
            <div className="chat-window-state">
                Loading conversation...
            </div>
        );
    }


    if (isError) {
        return (
            <div
                className="chat-window-state"
                role="alert"
            >
                <p>{errorMessage}</p>

                <button
                    type="button"
                    onClick={() => {
                        refetchChat();
                        refetchMessages();
                    }}
                >
                    Try Again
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
                            </div>

                            <div className="chat-window-header-info">
                                <h2>{displayData.title}</h2>
                                {typingText ? (
                                    <p className="chat-header-subtitle typing">{typingText}</p>
                                ) : (
                                    (displayData.isGroup
                                        ? `${chat?.participants?.length || 0} members`
                                        : (displayData?.otherParticipant?.is_online ? "online" : "")) && (
                                        <p className="chat-header-subtitle">
                                            {displayData.isGroup
                                                ? `${chat?.participants?.length || 0} members`
                                                : (displayData?.otherParticipant?.is_online ? "online" : "")}
                                        </p>
                                    )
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


                <div className="chat-message-area" ref={chatMessageAreaRef}>

                    {pinnedMessages && pinnedMessages.length > 0 && (
                        <div className="wa-pinned-message-bar">
                            <div
                                className="wa-pinned-content"
                                onClick={() => handleJumpToPinnedMessage(pinnedMessages[0]?.id)}
                                title="Click to jump to pinned message"
                                style={{ cursor: "pointer" }}
                            >
                                <span className="wa-pinned-icon">📌</span>
                                <div className="wa-pinned-text-wrap">
                                    <span className="wa-pinned-title">Pinned Message</span>
                                    <p className="wa-pinned-text">
                                        {getMessageLabel(pinnedMessages[0], currentUser)}
                                    </p>
                                </div>
                            </div>
                            {(pinnedMessages[0]?.pinned_by === currentUser?.phone_number ||
                                currentUser?.system_role === "SYSTEM_ADMIN" ||
                                (chat?.chat_type === "GROUP" && groupMetadata?.isAdmin)) && (
                                <button
                                    type="button"
                                    className="wa-pinned-close-btn"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleUnpinPinnedMessage(pinnedMessages[0].id);
                                    }}
                                    title="Unpin message"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    )}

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
                        />
                    )}
                </footer>

            </section>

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
