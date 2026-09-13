import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
    WHITEBOARD_TOOLS,
    setWhiteboardTool,
    setWhiteboardColor,
    setWhiteboardWidth,
    setWhiteboardOpacity,
    zoomIn,
    zoomOut,
    resetView,
} from "../../store/slices/whiteboardSlice";

const TOOL_ITEMS = [
    {
        type: WHITEBOARD_TOOLS.DRAW,
        label: "Draw",
        shortLabel: "Draw",
        icon: "✏️",
    },
    {
        type: WHITEBOARD_TOOLS.PAN,
        label: "Pan",
        shortLabel: "Pan",
        icon: "🖐️",
    },
    {
        type: WHITEBOARD_TOOLS.ERASE,
        label: "Erase",
        shortLabel: "Erase",
        icon: "🧽",
    },
    {
        type: WHITEBOARD_TOOLS.LINE,
        label: "Line",
        shortLabel: "Line",
        icon: "／",
    },
    {
        type: WHITEBOARD_TOOLS.RECTANGLE,
        label: "Rectangle",
        shortLabel: "Rect",
        icon: "▭",
    },
    {
        type: WHITEBOARD_TOOLS.CIRCLE,
        label: "Circle",
        shortLabel: "Circle",
        icon: "◯",
    },
    {
        type: WHITEBOARD_TOOLS.ARROW,
        label: "Arrow",
        shortLabel: "Arrow",
        icon: "➜",
    },
    {
        type: WHITEBOARD_TOOLS.TEXT,
        label: "Text",
        shortLabel: "Text",
        icon: "T",
    },
];

const WhiteboardToolbar = ({ onClear, onUndo, onRedo, canUndo, canRedo }) => {
    const dispatch = useDispatch();
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const { selectedTool, color, width, opacity, zoom } = useSelector(
        (state) => state.whiteboard
    );

    const isErase = selectedTool === WHITEBOARD_TOOLS.ERASE;

    // Keyboard shortcuts: Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (
                e.target.tagName === "INPUT" ||
                e.target.tagName === "TEXTAREA" ||
                e.target.isContentEditable
            ) {
                return;
            }

            const isCtrlOrMeta = e.ctrlKey || e.metaKey;
            if (!isCtrlOrMeta) return;

            if (e.key === "z" || e.key === "Z") {
                if (e.shiftKey) {
                    e.preventDefault();
                    if (canRedo && onRedo) onRedo();
                } else {
                    e.preventDefault();
                    if (canUndo && onUndo) onUndo();
                }
            } else if (e.key === "y" || e.key === "Y") {
                e.preventDefault();
                if (canRedo && onRedo) onRedo();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onUndo, onRedo, canUndo, canRedo]);

    const handleClearClick = () => {
        if (!onClear) return;
        setShowConfirmModal(true);
    };

    const handleConfirmClear = () => {
        setShowConfirmModal(false);
        if (onClear) {
            onClear();
        }
    };

    return (
        <div className="whiteboard-toolbar">
            <div className="whiteboard-tools">
                {TOOL_ITEMS.map((tool) => (
                    <button
                        key={tool.type}
                        type="button"
                        title={tool.label}
                        aria-label={tool.label}
                        className={
                            selectedTool === tool.type
                                ? "whiteboard-tool-btn active"
                                : "whiteboard-tool-btn"
                        }
                        onClick={() => dispatch(setWhiteboardTool(tool.type))}
                    >
                        <span className="whiteboard-tool-icon">{tool.icon}</span>
                        <span className="whiteboard-tool-label full-label">{tool.label}</span>
                        <span className="whiteboard-tool-label short-label">{tool.shortLabel || tool.label}</span>
                    </button>
                ))}

                <div className="whiteboard-tools-divider" />

                <button
                    type="button"
                    className="whiteboard-action-btn whiteboard-undo-btn"
                    onClick={onUndo}
                    disabled={!canUndo}
                    title="Undo (Ctrl+Z)"
                    aria-label="Undo"
                >
                    <span className="whiteboard-tool-icon">↩</span>
                    <span className="whiteboard-tool-label full-label">Undo</span>
                    <span className="whiteboard-tool-label short-label">Undo</span>
                </button>

                <button
                    type="button"
                    className="whiteboard-action-btn whiteboard-redo-btn"
                    onClick={onRedo}
                    disabled={!canRedo}
                    title="Redo (Ctrl+Y)"
                    aria-label="Redo"
                >
                    <span className="whiteboard-tool-icon">↪</span>
                    <span className="whiteboard-tool-label full-label">Redo</span>
                    <span className="whiteboard-tool-label short-label">Redo</span>
                </button>

                {onClear && (
                    <button
                        type="button"
                        className="whiteboard-clear-btn"
                        onClick={handleClearClick}
                        title="Clear whiteboard for all participants"
                        aria-label="Clear whiteboard for all participants"
                    >
                        <span>🗑️</span>
                        <span className="whiteboard-tool-label">Clear</span>
                    </button>
                )}
            </div>

            <div className="whiteboard-style-controls">
                <label className="whiteboard-control">
                    <span>Color</span>
                    <input
                        type="color"
                        value={color}
                        onChange={(event) =>
                            dispatch(setWhiteboardColor(event.target.value))
                        }
                        disabled={isErase}
                    />
                </label>

                <label className="whiteboard-control">
                    <span>Width</span>
                    <input
                        type="range"
                        min="1"
                        max="30"
                        step="1"
                        value={width}
                        onChange={(event) =>
                            dispatch(setWhiteboardWidth(Number(event.target.value)))
                        }
                    />
                    <div
                        className="whiteboard-width-preview"
                        title={`Stroke width: ${width}px`}
                        style={{
                            width: `${Math.max(width, 4)}px`,
                            height: `${Math.max(width, 4)}px`,
                            borderRadius: "50%",
                            background: isErase ? "#64748b" : color,
                            opacity,
                        }}
                    />
                    <span className="whiteboard-control-value">{width}px</span>
                </label>

                <label className="whiteboard-control">
                    <span>Opacity</span>
                    <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.1"
                        value={opacity}
                        onChange={(event) =>
                            dispatch(setWhiteboardOpacity(Number(event.target.value)))
                        }
                    />
                    <span className="whiteboard-control-value">
                        {Math.round(opacity * 100)}%
                    </span>
                </label>
            </div>

            {showConfirmModal && (
                <div
                    className="whiteboard-confirm-overlay"
                    onClick={() => setShowConfirmModal(false)}
                >
                    <div
                        className="whiteboard-confirm-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="whiteboard-confirm-icon">🗑️</div>
                        <h3 className="whiteboard-confirm-title">Clear Whiteboard?</h3>
                        <p className="whiteboard-confirm-message">
                            Are you sure you want to clear all drawings from the whiteboard? This will clear the canvas for all participants in real time.
                        </p>
                        <div className="whiteboard-confirm-actions">
                            <button
                                type="button"
                                className="whiteboard-confirm-cancel-btn"
                                onClick={() => setShowConfirmModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="whiteboard-confirm-delete-btn"
                                onClick={handleConfirmClear}
                            >
                                Clear All
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WhiteboardToolbar;
