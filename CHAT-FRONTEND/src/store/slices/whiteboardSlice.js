import { createSlice } from "@reduxjs/toolkit";

export const WHITEBOARD_TOOLS = {
    DRAW: "DRAW",
    ERASE: "ERASE",
    TEXT: "TEXT",
    RECTANGLE: "RECTANGLE",
    CIRCLE: "CIRCLE",
    LINE: "LINE",
    ARROW: "ARROW",
    PAN: "PAN",
};

const initialState = {
    chatId: null,

    isOpen: false,
    isJoined: false,
    historyLoaded: false,

    operations: [],
    undoneStrokes: [], // Stack of undone strokes for Redo

    selectedTool: WHITEBOARD_TOOLS.DRAW,

    color: "#111827",
    width: 3,
    opacity: 1,

    zoom: 1.0,
    panX: 0,
    panY: 0,
    isMaximized: false,

    error: null,
};

const whiteboardSlice = createSlice({
    name: "whiteboard",
    initialState,
    reducers: {
        openWhiteboard: (state, action) => {
            const chatId = String(action.payload);
            state.chatId = chatId;
            state.isOpen = true;
            state.isJoined = false;
            state.historyLoaded = false;
            state.operations = [];
            state.undoneStrokes = [];
            state.zoom = 1.0;
            state.panX = 0;
            state.panY = 0;
            state.isMaximized = false;
            state.error = null;
        },

        closeWhiteboard: (state) => {
            state.chatId = null;
            state.isOpen = false;
            state.isJoined = false;
            state.historyLoaded = false;
            state.operations = [];
            state.undoneStrokes = [];
            state.zoom = 1.0;
            state.panX = 0;
            state.panY = 0;
            state.isMaximized = false;
            state.error = null;
        },

        setWhiteboardJoined: (state, action) => {
            state.isJoined = Boolean(action.payload);
        },

        setWhiteboardHistory: (state, action) => {
            const { chatId, operations } = action.payload || {};

            if (String(chatId) !== String(state.chatId)) {
                return;
            }

            state.operations = Array.isArray(operations) ? operations : [];
            state.undoneStrokes = [];
            state.historyLoaded = true;
            state.isJoined = true;
        },

        appendWhiteboardOperation: (state, action) => {
            const operation = action.payload;

            if (!operation || String(operation.chat_id) !== String(state.chatId)) {
                return;
            }

            state.operations.push(operation);

            if (state.operations.length > 5000) {
                state.operations = state.operations.slice(-5000);
            }
        },

        clearUndoneStrokes: (state) => {
            state.undoneStrokes = [];
        },

        undoStroke: (state, action) => {
            if (state.operations.length === 0) {
                return;
            }

            const { userId, strokeId } = action.payload || {};
            let targetStrokeId = strokeId || null;
            let targetOpIndex = -1;

            if (targetStrokeId) {
                targetOpIndex = state.operations.findIndex(
                    (op) => op.strokeId === targetStrokeId
                );
            } else if (userId) {
                // Find last operation by this user
                for (let i = state.operations.length - 1; i >= 0; i--) {
                    if (state.operations[i].userId === userId) {
                        targetOpIndex = i;
                        targetStrokeId = state.operations[i].strokeId || null;
                        break;
                    }
                }
            }

            // Fallback: if no user match or no user specified, take the last operation
            if (targetOpIndex === -1 && state.operations.length > 0) {
                targetOpIndex = state.operations.length - 1;
                targetStrokeId = state.operations[targetOpIndex].strokeId || null;
            }

            if (targetOpIndex === -1) {
                return;
            }

            let removedOps = [];
            if (targetStrokeId) {
                removedOps = state.operations.filter(
                    (op) => op.strokeId === targetStrokeId
                );
                state.operations = state.operations.filter(
                    (op) => op.strokeId !== targetStrokeId
                );
            } else {
                removedOps = state.operations.splice(targetOpIndex, 1);
            }

            if (removedOps.length > 0) {
                state.undoneStrokes.push({
                    strokeId: targetStrokeId || `stroke_${Date.now()}`,
                    operations: removedOps,
                });
            }
        },

        redoStroke: (state) => {
            if (state.undoneStrokes.length === 0) {
                return;
            }

            const restored = state.undoneStrokes.pop();
            if (restored && Array.isArray(restored.operations) && restored.operations.length > 0) {
                state.operations.push(...restored.operations);
            }
        },

        removeStrokeById: (state, action) => {
            const { strokeId } = action.payload || {};
            if (!strokeId) return;

            state.operations = state.operations.filter(
                (op) => op.strokeId !== strokeId
            );
            state.undoneStrokes = state.undoneStrokes.filter(
                (s) => s.strokeId !== strokeId
            );
        },

        clearWhiteboardOperations: (state, action) => {
            const chatId = action.payload;

            if (String(chatId) !== String(state.chatId)) {
                return;
            }

            state.operations = [];
            state.undoneStrokes = [];
        },

        setWhiteboardTool: (state, action) => {
            const tool = action.payload;
            if (Object.values(WHITEBOARD_TOOLS).includes(tool)) {
                state.selectedTool = tool;
            }
        },

        setWhiteboardColor: (state, action) => {
            if (typeof action.payload === "string") {
                state.color = action.payload;
            }
        },

        setWhiteboardWidth: (state, action) => {
            const width = Number(action.payload);
            if (Number.isFinite(width) && width > 0) {
                state.width = width;
            }
        },

        setWhiteboardOpacity: (state, action) => {
            const opacity = Number(action.payload);
            if (Number.isFinite(opacity) && opacity >= 0 && opacity <= 1) {
                state.opacity = opacity;
            }
        },

        setWhiteboardZoom: (state, action) => {
            const zoom = Number(action.payload);
            if (Number.isFinite(zoom)) {
                state.zoom = Math.min(Math.max(zoom, 0.2), 5.0);
            }
        },

        zoomIn: (state) => {
            state.zoom = Math.min(Math.round((state.zoom + 0.25) * 100) / 100, 5.0);
        },

        zoomOut: (state) => {
            state.zoom = Math.max(Math.round((state.zoom - 0.25) * 100) / 100, 0.2);
        },

        resetZoom: (state) => {
            state.zoom = 1.0;
        },

        setPan: (state, action) => {
            const { x, y } = action.payload || {};
            if (Number.isFinite(x) && Number.isFinite(y)) {
                state.panX = x;
                state.panY = y;
            }
        },

        panBy: (state, action) => {
            const { dx, dy } = action.payload || {};
            if (Number.isFinite(dx) && Number.isFinite(dy)) {
                state.panX += dx;
                state.panY += dy;
            }
        },

        resetView: (state) => {
            state.zoom = 1.0;
            state.panX = 0;
            state.panY = 0;
        },

        toggleWhiteboardMaximized: (state) => {
            state.isMaximized = !state.isMaximized;
        },

        setWhiteboardError: (state, action) => {
            state.error = action.payload || null;
        },
    },
});

export const {
    openWhiteboard,
    closeWhiteboard,
    setWhiteboardJoined,
    setWhiteboardHistory,
    appendWhiteboardOperation,
    clearUndoneStrokes,
    undoStroke,
    redoStroke,
    removeStrokeById,
    clearWhiteboardOperations,
    setWhiteboardTool,
    setWhiteboardColor,
    setWhiteboardWidth,
    setWhiteboardOpacity,
    setWhiteboardZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    setPan,
    panBy,
    resetView,
    toggleWhiteboardMaximized,
    setWhiteboardError,
} = whiteboardSlice.actions;

export default whiteboardSlice.reducer;
