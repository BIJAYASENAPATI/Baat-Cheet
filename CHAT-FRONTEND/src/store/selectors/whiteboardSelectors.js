export const selectWhiteboard = (state) => state.whiteboard;

export const selectWhiteboardOperations = (state) =>
    state.whiteboard.operations;

export const selectWhiteboardTool = (state) =>
    state.whiteboard.selectedTool;

export const selectWhiteboardColor = (state) => state.whiteboard.color;

export const selectWhiteboardWidth = (state) => state.whiteboard.width;

export const selectWhiteboardOpacity = (state) => state.whiteboard.opacity;

export const selectWhiteboardOpen = (state) => state.whiteboard.isOpen;

export const selectWhiteboardJoined = (state) => state.whiteboard.isJoined;

export const selectWhiteboardHistoryLoaded = (state) =>
    state.whiteboard.historyLoaded;

export const selectWhiteboardError = (state) => state.whiteboard.error;
