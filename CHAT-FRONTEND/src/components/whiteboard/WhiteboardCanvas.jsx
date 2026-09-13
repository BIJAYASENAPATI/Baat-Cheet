import { useRef, useEffect, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { WHITEBOARD_TOOLS, zoomIn, zoomOut, resetView, panBy } from "../../store/slices/whiteboardSlice";
import { renderOperation, renderOperationsHistory } from "../../utils/canvasRenderer";
import { toNormalizedCoords } from "../../utils/whiteboard";

const WhiteboardCanvas = ({ emitDrawOperation }) => {
    const dispatch = useDispatch();
    const containerRef = useRef(null);
    const canvasRef = useRef(null);

    const { operations, selectedTool, color, width, opacity, zoom, panX, panY } = useSelector(
        (state) => state.whiteboard
    );

    const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
    const isPointerDownRef = useRef(false);
    const isPanningRef = useRef(false);
    const lastPanPosRef = useRef(null);
    const startPointRef = useRef(null);
    const lastPointRef = useRef(null);
    const currentStrokeIdRef = useRef(null);
    const [previewOperation, setPreviewOperation] = useState(null);

    // Text tool state
    const [textInputState, setTextInputState] = useState(null);
    const textInputStateRef = useRef(null);
    const inputRef = useRef(null);

    const updateTextInputState = useCallback((val) => {
        textInputStateRef.current = val;
        setTextInputState(val);
    }, []);

    // Focus input element reliably when text input opens at a position
    useEffect(() => {
        if (textInputState && inputRef.current) {
            inputRef.current.focus();
        }
    }, [textInputState?.normX, textInputState?.normY]);

    // Handle canvas resizing
    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;

        const updateSize = () => {
            const rect = container.getBoundingClientRect();
            const newWidth = Math.floor(rect.width);
            const newHeight = Math.floor(rect.height);

            if (newWidth !== canvas.width || newHeight !== canvas.height) {
                canvas.width = newWidth;
                canvas.height = newHeight;
                setCanvasSize({ width: newWidth, height: newHeight });
            }
        };

        updateSize();

        const observer = new ResizeObserver(() => {
            updateSize();
        });
        observer.observe(container);

        return () => {
            observer.disconnect();
        };
    }, []);

    // Re-render operations history & preview whenever operations, preview, size, zoom, or pan changes
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !canvasSize.width || !canvasSize.height) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        renderOperationsHistory(ctx, operations, canvasSize.width, canvasSize.height, zoom, panX, panY);

        if (previewOperation) {
            renderOperation(ctx, previewOperation, canvasSize.width, canvasSize.height, zoom, panX, panY);
        }
    }, [operations, previewOperation, canvasSize, zoom, panX, panY]);

    // Reset draft/preview & text input state when board is cleared
    useEffect(() => {
        if (operations.length === 0) {
            setPreviewOperation(null);
            updateTextInputState(null);
            isPointerDownRef.current = false;
            startPointRef.current = null;
            lastPointRef.current = null;
            currentStrokeIdRef.current = null;
        }
    }, [operations.length, updateTextInputState]);

    const getCanvasPoint = useCallback((e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { normX: 0, normY: 0, pxX: 0, pxY: 0 };

        const rect = canvas.getBoundingClientRect();
        let pxX = e.clientX - rect.left;
        let pxY = e.clientY - rect.top;

        if (zoom !== 1 || panX !== 0 || panY !== 0) {
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            pxX = (pxX - (centerX + panX)) / zoom + centerX;
            pxY = (pxY - (centerY + panY)) / zoom + centerY;
        }

        const { x: normX, y: normY } = toNormalizedCoords(
            pxX,
            pxY,
            rect.width,
            rect.height
        );

        return { normX, normY, pxX, pxY };
    }, [zoom, panX, panY]);

    const submitTextInput = useCallback((explicitValue) => {
        const state = textInputStateRef.current;
        if (!state) return;

        const valToSubmit = typeof explicitValue === "string" ? explicitValue : state.value;
        const trimmed = valToSubmit ? valToSubmit.trim() : "";

        if (trimmed) {
            emitDrawOperation({
                type: WHITEBOARD_TOOLS.TEXT,
                strokeId: `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
                x1: state.normX,
                y1: state.normY,
                text: trimmed,
                color,
                width,
                opacity,
            });
        }

        updateTextInputState(null);
    }, [emitDrawOperation, color, width, opacity, updateTextInputState]);

    const handlePointerDown = (e) => {
        // Handle Pan tool, Middle Mouse (button 1), or Right Mouse (button 2) click
        if (selectedTool === WHITEBOARD_TOOLS.PAN || e.button === 1 || e.button === 2) {
            isPanningRef.current = true;
            lastPanPosRef.current = { x: e.clientX, y: e.clientY };
            return;
        }

        if (e.button !== 0) return; // Only primary mouse click / touch

        const { normX, normY, pxX, pxY } = getCanvasPoint(e);

        if (selectedTool === WHITEBOARD_TOOLS.TEXT) {
            if (textInputStateRef.current) {
                submitTextInput();
            }
            updateTextInputState({
                normX,
                normY,
                pxX,
                pxY,
                value: "",
            });
            return;
        }

        // Close any existing text input if switching tools or clicking elsewhere
        if (textInputStateRef.current) {
            submitTextInput();
        }

        isPointerDownRef.current = true;
        currentStrokeIdRef.current = `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        startPointRef.current = { normX, normY };
        lastPointRef.current = { normX, normY };
    };

    const handlePointerMove = (e) => {
        if (isPanningRef.current && lastPanPosRef.current) {
            const dx = e.clientX - lastPanPosRef.current.x;
            const dy = e.clientY - lastPanPosRef.current.y;
            lastPanPosRef.current = { x: e.clientX, y: e.clientY };
            dispatch(panBy({ dx, dy }));
            return;
        }

        if (!isPointerDownRef.current) return;

        const { normX, normY } = getCanvasPoint(e);
        const start = startPointRef.current;
        const last = lastPointRef.current;
        if (!start || !last) return;

        if (
            selectedTool === WHITEBOARD_TOOLS.DRAW ||
            selectedTool === WHITEBOARD_TOOLS.ERASE
        ) {
            // Continuously emit small stroke segments with shared strokeId
            emitDrawOperation({
                type: selectedTool,
                strokeId: currentStrokeIdRef.current,
                x1: last.normX,
                y1: last.normY,
                x2: normX,
                y2: normY,
                color,
                width,
                opacity,
            });

            lastPointRef.current = { normX, normY };
        } else if (
            selectedTool === WHITEBOARD_TOOLS.LINE ||
            selectedTool === WHITEBOARD_TOOLS.RECTANGLE ||
            selectedTool === WHITEBOARD_TOOLS.CIRCLE ||
            selectedTool === WHITEBOARD_TOOLS.ARROW
        ) {
            // Update live shape preview
            setPreviewOperation({
                type: selectedTool,
                strokeId: currentStrokeIdRef.current,
                x1: start.normX,
                y1: start.normY,
                x2: normX,
                y2: normY,
                color,
                width,
                opacity,
            });
        }
    };

    const handlePointerUp = (e) => {
        if (isPanningRef.current) {
            isPanningRef.current = false;
            lastPanPosRef.current = null;
        }

        if (!isPointerDownRef.current) return;
        isPointerDownRef.current = false;

        const { normX, normY } = getCanvasPoint(e);
        const start = startPointRef.current;

        if (
            start &&
            (selectedTool === WHITEBOARD_TOOLS.LINE ||
                selectedTool === WHITEBOARD_TOOLS.RECTANGLE ||
                selectedTool === WHITEBOARD_TOOLS.CIRCLE ||
                selectedTool === WHITEBOARD_TOOLS.ARROW)
        ) {
            // Finalize shape operation and emit
            emitDrawOperation({
                type: selectedTool,
                strokeId: currentStrokeIdRef.current || `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
                x1: start.normX,
                y1: start.normY,
                x2: normX,
                y2: normY,
                color,
                width,
                opacity,
            });

            setPreviewOperation(null);
        }

        startPointRef.current = null;
        lastPointRef.current = null;
        currentStrokeIdRef.current = null;
    };

    const handlePointerCancel = () => {
        isPanningRef.current = false;
        lastPanPosRef.current = null;
        isPointerDownRef.current = false;
        startPointRef.current = null;
        lastPointRef.current = null;
        currentStrokeIdRef.current = null;
        setPreviewOperation(null);
    };

    // Screen overlay coordinates for text input box
    const overlayScreenX =
        textInputState && canvasSize.width
            ? (textInputState.normX * canvasSize.width - canvasSize.width / 2) * zoom +
              canvasSize.width / 2 +
              panX
            : textInputState?.pxX || 0;

    const overlayScreenY =
        textInputState && canvasSize.height
            ? (textInputState.normY * canvasSize.height - canvasSize.height / 2) * zoom +
              canvasSize.height / 2 +
              panY
            : textInputState?.pxY || 0;

    return (
        <div
            ref={containerRef}
            className={`whiteboard-canvas-container ${
                selectedTool === WHITEBOARD_TOOLS.PAN ? "panning" : ""
            }`}
            style={{
                backgroundSize: `${Math.round(24 * zoom)}px ${Math.round(24 * zoom)}px`,
                backgroundPosition: `${panX}px ${panY}px`,
            }}
        >
            <canvas
                ref={canvasRef}
                className="whiteboard-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onPointerLeave={handlePointerUp}
                onContextMenu={(e) => e.preventDefault()}
                onWheel={(e) => {
                    e.preventDefault();
                    if (e.deltaY < 0) {
                        dispatch(zoomIn());
                    } else {
                        dispatch(zoomOut());
                    }
                }}
            />

            {textInputState && (
                <div
                    className="whiteboard-text-input-wrapper"
                    style={{
                        left: `${overlayScreenX}px`,
                        top: `${overlayScreenY}px`,
                        transform: `scale(${zoom}) translate(0, -50%)`,
                        transformOrigin: "top left",
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    <input
                        ref={inputRef}
                        type="text"
                        autoFocus
                        className="whiteboard-text-input"
                        style={{
                            color,
                            fontSize: `${Math.max(16, width * 4)}px`,
                        }}
                        value={textInputState.value}
                        onChange={(e) => {
                            const val = e.target.value;
                            if (textInputStateRef.current) {
                                updateTextInputState({
                                    ...textInputStateRef.current,
                                    value: val,
                                });
                            }
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                submitTextInput(e.target.value);
                            } else if (e.key === "Escape") {
                                updateTextInputState(null);
                            }
                        }}
                        onBlur={(e) => {
                            if (e.target.value && e.target.value.trim()) {
                                submitTextInput(e.target.value);
                            }
                        }}
                        placeholder="Type text & press Enter..."
                    />
                </div>
            )}

            {/* Floating Zoom Controls Widget */}
            <div className="whiteboard-floating-zoom">
                <button
                    type="button"
                    className="whiteboard-zoom-btn"
                    onClick={() => dispatch(zoomOut())}
                    title="Zoom Out (-)"
                    aria-label="Zoom Out"
                    disabled={zoom <= 0.2}
                >
                    −
                </button>
                <button
                    type="button"
                    className="whiteboard-zoom-badge"
                    onClick={() => dispatch(resetView())}
                    title="Click to reset zoom & pan view"
                    aria-label="Reset Zoom & Pan View"
                >
                    {Math.round(zoom * 100)}%
                </button>
                <button
                    type="button"
                    className="whiteboard-zoom-btn"
                    onClick={() => dispatch(zoomIn())}
                    title="Zoom In (+)"
                    aria-label="Zoom In"
                    disabled={zoom >= 5.0}
                >
                    +
                </button>
            </div>
        </div>
    );
};

export default WhiteboardCanvas;
