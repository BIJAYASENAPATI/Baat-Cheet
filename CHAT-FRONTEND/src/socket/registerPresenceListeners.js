import { setUserPresence } from "../store/slices/presenceSlice";
import { chatApi } from "../api/chatApi";
import { userApi } from "../api/userApi";

export const registerPresenceListeners = (socket, dispatch) => {
    if (!socket) return () => {};

    const handleUserOnline = (data) => {
        const userId = data?.userId || data?.phone_number || data?.id;
        if (!userId) return;

        // 1. Update central presence slice
        dispatch(
            setUserPresence({
                userId,
                is_online: true,
            })
        );

        // 2. Update RTK Query cache for user profile
        try {
            dispatch(
                userApi.util.updateQueryData("getUserProfile", userId, (draft) => {
                    if (draft) {
                        draft.is_online = true;
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }

        // 3. Update RTK Query cache for getChats list
        try {
            dispatch(
                chatApi.util.updateQueryData("getChats", undefined, (draft) => {
                    if (Array.isArray(draft)) {
                        draft.forEach((chat) => {
                            if (Array.isArray(chat?.participants)) {
                                chat.participants.forEach((p) => {
                                    if (p.phone_number === userId) {
                                        p.is_online = true;
                                    }
                                });
                            }
                        });
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }

        // 4. Update RTK Query cache for getConversations list
        try {
            dispatch(
                chatApi.util.updateQueryData("getConversations", undefined, (draft) => {
                    if (Array.isArray(draft)) {
                        draft.forEach((chat) => {
                            if (Array.isArray(chat?.participants)) {
                                chat.participants.forEach((p) => {
                                    if (p.phone_number === userId) {
                                        p.is_online = true;
                                    }
                                });
                            }
                        });
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }
    };

    const handleUserOffline = (data) => {
        const userId = data?.userId || data?.phone_number || data?.id;
        if (!userId) return;

        const lastSeen = data?.last_seen || data?.lastSeen || null;

        // 1. Update central presence slice
        dispatch(
            setUserPresence({
                userId,
                is_online: false,
                last_seen: lastSeen,
            })
        );

        // 2. Update RTK Query cache for user profile
        try {
            dispatch(
                userApi.util.updateQueryData("getUserProfile", userId, (draft) => {
                    if (draft) {
                        draft.is_online = false;
                        if (lastSeen) {
                            draft.last_seen = lastSeen;
                        }
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }

        // 3. Update RTK Query cache for getChats list
        try {
            dispatch(
                chatApi.util.updateQueryData("getChats", undefined, (draft) => {
                    if (Array.isArray(draft)) {
                        draft.forEach((chat) => {
                            if (Array.isArray(chat?.participants)) {
                                chat.participants.forEach((p) => {
                                    if (p.phone_number === userId) {
                                        p.is_online = false;
                                        if (lastSeen) {
                                            p.last_seen = lastSeen;
                                        }
                                    }
                                });
                            }
                        });
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }

        // 4. Update RTK Query cache for getConversations list
        try {
            dispatch(
                chatApi.util.updateQueryData("getConversations", undefined, (draft) => {
                    if (Array.isArray(draft)) {
                        draft.forEach((chat) => {
                            if (Array.isArray(chat?.participants)) {
                                chat.participants.forEach((p) => {
                                    if (p.phone_number === userId) {
                                        p.is_online = false;
                                        if (lastSeen) {
                                            p.last_seen = lastSeen;
                                        }
                                    }
                                });
                            }
                        });
                    }
                })
            );
        } catch {
            // Ignore if query is not active in cache
        }
    };

    const handleStatusChanged = (data) => {
        if (data?.is_online) {
            handleUserOnline(data);
        } else {
            handleUserOffline(data);
        }
    };

    socket.on("userOnline", handleUserOnline);
    socket.on("userOffline", handleUserOffline);
    socket.on("user_status_changed", handleStatusChanged);

    return () => {
        socket.off("userOnline", handleUserOnline);
        socket.off("userOffline", handleUserOffline);
        socket.off("user_status_changed", handleStatusChanged);
    };
};
