import { baseApi } from "../api/baseApi";
import { syncUserFromResponse } from "../utils/syncUser";


export const registerNotificationListeners = (socket, dispatch) => {
    if (!socket) {
        return () => {};
    }

    const handleUserUpdated = (payload) => {
        dispatch(
            baseApi.util.invalidateTags([
                { type: "User" },
                { type: "UserSearch" },
                { type: "Chat" },
                { type: "Chat", id: "LIST" },
                { type: "Friend" },
                { type: "Friend", id: "LIST" },
                { type: "FriendRequest" },
                { type: "FriendRequest", id: "LIST" },
                { type: "AdminUser" },
                { type: "AdminUser", id: "LIST" },
                { type: "Message" },
                { type: "Notification" },
                { type: "Notification", id: "LIST" },
                { type: "Notification", id: "UNREAD_COUNT" },
                { type: "Contact" },
                { type: "Contact", id: "LIST" },
            ])
        );

        const userId = payload?.userId || payload?.phone_number || payload?.user?.phone_number;
        if (userId) {
            dispatch(
                baseApi.util.invalidateTags([
                    { type: "User", id: userId },
                    { type: "AdminUser", id: userId },
                    { type: "Chat", id: userId },
                ])
            );
        }

        if (payload?.user) {
            dispatch((_, getState) => {
                const state = getState();
                const currentUser = state?.auth?.user;
                if (currentUser && (currentUser.phone_number === userId || currentUser.id === userId)) {
                    syncUserFromResponse(payload.user, dispatch);
                }
            });
        }
    };

    const handleNewNotification = (payload) => {
        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Notification",
                    id: "LIST",
                },
                {
                    type: "Notification",
                    id: "UNREAD_COUNT",
                },
                {
                    type: "Notification",
                },
                {
                    type: "Report",
                    id: "MY_LIST",
                },
                {
                    type: "Report",
                    id: "ADMIN_LIST",
                },
                {
                    type: "Report",
                    id: "LIST",
                },
            ])
        );

        const notifType = payload?.notification?.type || payload?.type;

        if (
            notifType === "FRIEND_REQUEST" ||
            notifType === "FRIEND_REQUEST_ACCEPTED"
        ) {
            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "FriendRequest",
                        id: "LIST",
                    },
                    {
                        type: "Friend",
                        id: "LIST",
                    },
                    {
                        type: "Chat",
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                    {
                        type: "Contact",
                        id: "LIST",
                    },
                    {
                        type: "User",
                    },
                    {
                        type: "UserSearch",
                    },
                    {
                        type: "Notification",
                        id: "LIST",
                    },
                    {
                        type: "Notification",
                        id: "UNREAD_COUNT",
                    },
                ])
            );
        }

        if (
            notifType === "ACCOUNT_WARNING"
        ) {
            dispatch(
                baseApi.util.invalidateTags([
                    {
                        type: "Warning",
                        id: "LIST",
                    },
                    {
                        type: "Warning",
                        id: "UNACKNOWLEDGED",
                    },
                ])
            );
        }
    };

    const handleReceiveMessageGlobal = (message) => {
        if (!message) return;
        const chatId = message.chat_id;

        dispatch(
            baseApi.util.updateQueryData("getChats", undefined, (draftChats) => {
                if (Array.isArray(draftChats)) {
                    const target = draftChats.find((c) => Number(c.id) === Number(chatId));
                    if (target) {
                        target.last_message_at = message.created_at || new Date().toISOString();
                        target.updated_at = message.created_at || new Date().toISOString();
                        target.last_message = message;
                    }
                }
            })
        );

        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Chat",
                    id: "LIST",
                },
                {
                    type: "Chat",
                    id: chatId,
                },
                {
                    type: "Message",
                    id: `LATEST-${chatId}`,
                },
                {
                    type: "Notification",
                    id: "LIST",
                },
                {
                    type: "Notification",
                    id: "UNREAD_COUNT",
                },
            ])
        );
    };

    const handleMessageSeenGlobal = (data) => {
        if (!data) return;
        const chatId = data.chat_id;

        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Chat",
                    id: "LIST",
                },
                {
                    type: "Chat",
                    id: chatId,
                },
                {
                    type: "Message",
                    id: `LATEST-${chatId}`,
                },
                {
                    type: "Notification",
                    id: "LIST",
                },
                {
                    type: "Notification",
                    id: "UNREAD_COUNT",
                },
            ])
        );
    };

    const handleMessageDeliveredGlobal = (data) => {
        if (!data) return;
        const chatId = data.chat_id;

        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Chat",
                    id: "LIST",
                },
                {
                    type: "Chat",
                    id: chatId,
                },
            ])
        );
    };

    const handleReportUpdated = (data) => {
        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Report",
                    id: "MY_LIST",
                },
                {
                    type: "Report",
                    id: "ADMIN_LIST",
                },
                {
                    type: "Report",
                    id: "LIST",
                },
                ...(data?.id ? [{ type: "Report", id: data.id }] : []),
            ])
        );
    };

    const handleNewReportSubmitted = (data) => {
        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Report",
                    id: "ADMIN_LIST",
                },
                {
                    type: "Report",
                    id: "LIST",
                },
                {
                    type: "Report",
                    id: "MY_LIST",
                },
                ...(data?.id ? [{ type: "Report", id: data.id }] : []),
            ])
        );
    };

    const handleChatClearedForMe = (data) => {
        if (!data) return;
        const chatId = data.chat_id || data.chatId;
        dispatch(
            baseApi.util.invalidateTags([
                { type: "Chat", id: "LIST" },
                ...(chatId
                    ? [
                          { type: "Chat", id: chatId },
                          { type: "Message", id: `CHAT-${chatId}` },
                          { type: "Message", id: `LATEST-${chatId}` },
                      ]
                    : []),
            ])
        );
    };

    socket.on("userUpdated", handleUserUpdated);
    socket.on("userProfileUpdated", handleUserUpdated);
    socket.on("newNotification", handleNewNotification);
    socket.on("reportUpdated", handleReportUpdated);
    socket.on("newReportSubmitted", handleNewReportSubmitted);
    socket.on("receiveMessage", handleReceiveMessageGlobal);
    socket.on("messageSeen", handleMessageSeenGlobal);
    socket.on("messageDelivered", handleMessageDeliveredGlobal);
    socket.on("chatClearedForMe", handleChatClearedForMe);

    return () => {
        socket.off("userUpdated", handleUserUpdated);
        socket.off("userProfileUpdated", handleUserUpdated);
        socket.off("newNotification", handleNewNotification);
        socket.off("reportUpdated", handleReportUpdated);
        socket.off("newReportSubmitted", handleNewReportSubmitted);
        socket.off("receiveMessage", handleReceiveMessageGlobal);
        socket.off("messageSeen", handleMessageSeenGlobal);
        socket.off("messageDelivered", handleMessageDeliveredGlobal);
        socket.off("chatClearedForMe", handleChatClearedForMe);
    };
};