import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    setWhiteboardHistory,
    appendWhiteboardOperation,
    clearWhiteboardOperations,
    setWhiteboardError,
    closeWhiteboard,
} from "../store/slices/whiteboardSlice";
import { normalizeWhiteboardOperation } from "../utils/whiteboard";

export const useWhiteboardSocket = () => {
    const dispatch = useDispatch();
    const { chatId, isOpen, isJoined } = useSelector(
        (state) => state.whiteboard
    );
    const currentUser = useSelector((state) => state.auth.user);

    useEffect(() => {
        const socket = getSocket();

        if (!socket || !socket.connected || !isOpen || !chatId) {
            return;
        }

        // Join room on backend
        socket.emit("whiteboard:join", { chat_id: chatId });

        const handleHistory = (payload) => {
            if (!payload || String(payload.chat_id) !== String(chatId)) {
                return;
            }

            const rawOperations = Array.isArray(payload.operations)
                ? payload.operations
                : [];
            const normalizedHistory = rawOperations
                .map(normalizeWhiteboardOperation)
                .filter(Boolean);

            dispatch(
                setWhiteboardHistory({
                    chatId,
                    operations: normalizedHistory,
                })
            );
        };

        const handleUpdate = (operation) => {
            if (!operation || String(operation.chat_id) !== String(chatId)) {
                return;
            }

            const normalized = normalizeWhiteboardOperation(operation);
            if (normalized) {
                dispatch(appendWhiteboardOperation(normalized));
            }
        };

        const handleWhiteboardClear = (payload) => {
            const { chat_id } = payload || {};

            if (String(chat_id) !== String(chatId)) {
                return;
            }

            dispatch(clearWhiteboardOperations(chat_id));
        };

        const handleErrorEvent = (err) => {
            if (err && err.error) {
                dispatch(setWhiteboardError(err.error));
            }
        };

        socket.on("whiteboard:history", handleHistory);
        socket.on("whiteboard:update", handleUpdate);
        socket.on("whiteboard:clear", handleWhiteboardClear);
        socket.on("errorEvent", handleErrorEvent);

        return () => {
            socket.off("whiteboard:history", handleHistory);
            socket.off("whiteboard:update", handleUpdate);
            socket.off("whiteboard:clear", handleWhiteboardClear);
            socket.off("errorEvent", handleErrorEvent);

            if (socket.connected) {
                socket.emit("whiteboard:leave", { chat_id: chatId });
            }
        };
    }, [chatId, isOpen, dispatch]);

    const emitDrawOperation = useCallback(
        (operationPayload) => {
            const socket = getSocket();
            if (!socket || !socket.connected || !chatId) {
                return false;
            }

            const {
                type,
                x1,
                y1,
                x2,
                y2,
                text,
                color,
                width,
                opacity,
            } = operationPayload;

            // Sender creates complete operation with local metadata for instant Redux update
            const fullLocalOp = normalizeWhiteboardOperation({
                chat_id: chatId,
                userId: currentUser?.phone_number || "me",
                ts: Date.now(),
                type,
                x1,
                y1,
                x2,
                y2,
                text,
                color,
                width,
                opacity,
            });

            // 1. Immediately append to local Redux store
            if (fullLocalOp) {
                dispatch(appendWhiteboardOperation(fullLocalOp));
            }

            // 2. Emit strict payload required by backend
            const socketPayload = {
                chat_id: chatId,
                type,
                x1,
                y1,
                ...(x2 != null && { x2 }),
                ...(y2 != null && { y2 }),
                ...(text && { text }),
                ...(color && { color }),
                ...(width && { width }),
                ...(opacity != null && { opacity }),
            };

            socket.emit("whiteboard:draw", socketPayload);
            return true;
        },
        [chatId, currentUser?.phone_number, dispatch]
    );

    const clearBoard = useCallback(() => {
        const socket = getSocket();
        if (!socket || !socket.connected || !chatId) {
            return;
        }

        socket.emit("whiteboard:clear", { chat_id: chatId });
    }, [chatId]);

    const leaveWhiteboardSession = useCallback(() => {
        const socket = getSocket();
        if (socket && socket.connected && chatId) {
            socket.emit("whiteboard:leave", { chat_id: chatId });
        }
        dispatch(closeWhiteboard());
    }, [chatId, dispatch]);

    return {
        isJoined,
        emitDrawOperation,
        clearBoard,
        leaveWhiteboardSession,
    };
};
