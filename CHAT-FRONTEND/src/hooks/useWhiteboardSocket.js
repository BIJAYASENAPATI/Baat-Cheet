import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSocket } from "../socket/socketClient";
import {
    setWhiteboardHistory,
    appendWhiteboardOperation,
    clearWhiteboardOperations,
    clearUndoneStrokes,
    undoStroke,
    redoStroke,
    removeStrokeById,
    setWhiteboardError,
    closeWhiteboard,
} from "../store/slices/whiteboardSlice";
import { normalizeWhiteboardOperation } from "../utils/whiteboard";

export const useWhiteboardSocket = () => {
    const dispatch = useDispatch();
    const { chatId, isOpen, isJoined, operations, undoneStrokes } = useSelector(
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

        const handleWhiteboardUndo = (payload) => {
            const { chat_id, strokeId } = payload || {};
            if (String(chat_id) !== String(chatId)) {
                return;
            }
            if (strokeId) {
                dispatch(removeStrokeById({ strokeId }));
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
        socket.on("whiteboard:undo", handleWhiteboardUndo);
        socket.on("whiteboard:clear", handleWhiteboardClear);
        socket.on("errorEvent", handleErrorEvent);

        return () => {
            socket.off("whiteboard:history", handleHistory);
            socket.off("whiteboard:update", handleUpdate);
            socket.off("whiteboard:undo", handleWhiteboardUndo);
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
                strokeId,
                x1,
                y1,
                x2,
                y2,
                text,
                color,
                width,
                opacity,
            } = operationPayload;

            // Clear redo stack on new draw action
            dispatch(clearUndoneStrokes());

            // Sender creates complete operation with local metadata for instant Redux update
            const fullLocalOp = normalizeWhiteboardOperation({
                chat_id: chatId,
                userId: currentUser?.phone_number || "me",
                ts: Date.now(),
                strokeId: strokeId || null,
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
                strokeId: strokeId || null,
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

    const undo = useCallback(() => {
        if (!chatId || operations.length === 0) {
            return;
        }

        const myPhone = currentUser?.phone_number;
        let targetStrokeId = null;

        // Find last stroke made by this user
        for (let i = operations.length - 1; i >= 0; i--) {
            if (operations[i].userId === myPhone) {
                targetStrokeId = operations[i].strokeId || null;
                break;
            }
        }

        // Fallback to the very last stroke on the board
        if (!targetStrokeId && operations.length > 0) {
            targetStrokeId = operations[operations.length - 1].strokeId || null;
        }

        dispatch(undoStroke({ userId: myPhone, strokeId: targetStrokeId }));

        const socket = getSocket();
        if (socket && socket.connected && targetStrokeId) {
            socket.emit("whiteboard:undo", {
                chat_id: chatId,
                strokeId: targetStrokeId,
            });
        }
    }, [chatId, operations, currentUser?.phone_number, dispatch]);

    const redo = useCallback(() => {
        if (!chatId || undoneStrokes.length === 0) {
            return;
        }

        const strokeToRedo = undoneStrokes[undoneStrokes.length - 1];
        if (!strokeToRedo || !Array.isArray(strokeToRedo.operations) || strokeToRedo.operations.length === 0) {
            return;
        }

        dispatch(redoStroke());

        const socket = getSocket();
        if (socket && socket.connected) {
            strokeToRedo.operations.forEach((op) => {
                const socketPayload = {
                    chat_id: chatId,
                    type: op.type,
                    strokeId: op.strokeId,
                    x1: op.x1,
                    y1: op.y1,
                    ...(op.x2 != null && { x2: op.x2 }),
                    ...(op.y2 != null && { y2: op.y2 }),
                    ...(op.text && { text: op.text }),
                    ...(op.color && { color: op.color }),
                    ...(op.width && { width: op.width }),
                    ...(op.opacity != null && { opacity: op.opacity }),
                };
                socket.emit("whiteboard:draw", socketPayload);
            });
        }
    }, [chatId, undoneStrokes, dispatch]);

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

    const canUndo = operations.length > 0;
    const canRedo = undoneStrokes.length > 0;

    return {
        isJoined,
        emitDrawOperation,
        clearBoard,
        leaveWhiteboardSession,
        undo,
        redo,
        canUndo,
        canRedo,
    };
};
