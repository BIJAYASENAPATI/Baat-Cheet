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

        clearWhiteboardOperations: (state, action) => {
            const chatId = action.payload;

            if (String(chatId) !== String(state.chatId)) {
                return;
            }

            state.operations = [];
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
