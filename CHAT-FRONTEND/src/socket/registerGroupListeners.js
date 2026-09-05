import { baseApi } from "../api/baseApi";


export const registerGroupListeners = (socket, dispatch) => {
    if (!socket) {
        return () => {};
    }

    const handleGroupUpdated = (payload) => {
        const chatId = Number(payload?.chat_id);

        if (!Number.isInteger(chatId) || chatId <= 0) {
            return;
        }

        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Chat",
                    id: chatId,
                },
                {
                    type: "Chat",
                    id: "LIST",
                },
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

    const handleRemovedFromGroup = (payload) => {
        const chatId = Number(payload?.chat_id);

        if (!Number.isInteger(chatId) || chatId <= 0) {
            return;
        }

        dispatch(
            baseApi.util.invalidateTags([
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

        window.dispatchEvent(
            new CustomEvent("chat:removed-from-group", {
                detail: {
                    chatId,
                },
            })
        );
    };

    const handleAddedToGroup = (payload) => {
        const chatId = Number(payload?.chat_id);

        if (!Number.isInteger(chatId) || chatId <= 0) {
            return;
        }

        dispatch(
            baseApi.util.invalidateTags([
                {
                    type: "Chat",
                    id: chatId,
                },
                {
                    type: "Chat",
                    id: "LIST",
                },
                {
                    type: "Message",
                    id: `CHAT-${chatId}`,
                },
            ])
        );

        window.dispatchEvent(
            new CustomEvent("chat:added-to-group", {
                detail: {
                    chatId,
                },
            })
        );
    };

    socket.on("groupUpdated", handleGroupUpdated);
    socket.on("removedFromGroup", handleRemovedFromGroup);
    socket.on("addedToGroup", handleAddedToGroup);

    return () => {
        socket.off("groupUpdated", handleGroupUpdated);
        socket.off("removedFromGroup", handleRemovedFromGroup);
        socket.off("addedToGroup", handleAddedToGroup);
    };
};
