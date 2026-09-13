import { useDispatch, useSelector } from "react-redux";
import { useWhiteboardSocket } from "../../hooks/useWhiteboardSocket";
import { toggleWhiteboardMaximized } from "../../store/slices/whiteboardSlice";
import WhiteboardToolbar from "./WhiteboardToolbar";
import WhiteboardCanvas from "./WhiteboardCanvas";
import "./Whiteboard.css";

const WhiteboardPanel = () => {
    const dispatch = useDispatch();
    const {
        isJoined,
        emitDrawOperation,
        clearBoard,
        leaveWhiteboardSession,
        undo,
        redo,
        canUndo,
        canRedo,
    } = useWhiteboardSocket();
    const { error, historyLoaded, isMaximized } = useSelector((state) => state.whiteboard);

    return (
        <div className={`whiteboard-overlay ${isMaximized ? "maximized-overlay" : ""}`}>
            <div className={`whiteboard-panel ${isMaximized ? "maximized-panel" : ""}`}>
                <header className="whiteboard-header">
                    <div className="whiteboard-title">
                        <span className="whiteboard-title-text full-title">🎨 Collaborative Whiteboard</span>
                        <span className="whiteboard-title-text short-title">🎨 Whiteboard</span>
                        {!historyLoaded && (
                            <span className="whiteboard-status-badge">
                                ⏳ Joining...
                            </span>
                        )}
                        {historyLoaded && isJoined && (
                            <span className="whiteboard-status-badge live">
                                🟢 Live
                            </span>
                        )}
                    </div>
                    <div className="whiteboard-header-actions">
                        <button
                            type="button"
                            className="whiteboard-icon-btn"
                            onClick={() => dispatch(toggleWhiteboardMaximized())}
                            aria-label={isMaximized ? "Restore size" : "Maximize whiteboard"}
                            title={isMaximized ? "Restore size" : "Maximize whiteboard (Full screen)"}
                        >
                            {isMaximized ? "🗗" : "⛶"}
                        </button>
                        <button
                            type="button"
                            className="whiteboard-close-btn"
                            onClick={leaveWhiteboardSession}
                            aria-label="Close whiteboard"
                            title="Close whiteboard"
                        >
                            ✕
                        </button>
                    </div>
                </header>

                {error && (
                    <div className="whiteboard-error-banner">
                        ⚠️ {error}
                    </div>
                )}

                <WhiteboardToolbar
                    onClear={clearBoard}
                    onUndo={undo}
                    onRedo={redo}
                    canUndo={canUndo}
                    canRedo={canRedo}
                />

                <WhiteboardCanvas emitDrawOperation={emitDrawOperation} />
            </div>
        </div>
    );
};

export default WhiteboardPanel;
