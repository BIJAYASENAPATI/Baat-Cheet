import { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setMinimizedCall } from "../../store/slices/callSlice";
import { useCallDuration, formatCallDuration } from "../../hooks/useCallDuration";
import { useVideoCallControls } from "../../hooks/useVideoCallControls";
import RemoteVideo from "./RemoteVideo";
import LocalVideo from "./LocalVideo";

const MinimizedFloatingCallWidget = ({ onEndCall }) => {
    const dispatch = useDispatch();
    const {
        call,
        phase,
        connectedAt,
        isRemoteCameraEnabled,
        isRemoteScreenSharing,
    } = useSelector((state) => state.call);

    const { isMicEnabled, isCameraEnabled, toggleMic, toggleCamera } = useVideoCallControls();
    const duration = useCallDuration(connectedAt);

    const isVideoCall = call?.callType === "VIDEO";
    const peer = call?.recipient || call?.caller;
    const peerName = peer?.display_name || peer?.phone_number || "User";

    // Draggable position state (default to top-right corner)
    const [position, setPosition] = useState(() => ({
        x: window.innerWidth - (isVideoCall ? 260 : 240) - 20,
        y: 20,
    }));
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const posStartRef = useRef({ x: 0, y: 0 });
    const widgetRef = useRef(null);

    const handleMouseDown = (e) => {
        // Don't trigger drag if clicking an interactive button
        if (e.target.closest("button") || e.target.closest(".widget-action-btn")) {
            return;
        }
        setIsDragging(true);
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        posStartRef.current = { ...position };
    };

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging) return;

            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;

            const widgetWidth = widgetRef.current?.offsetWidth || (isVideoCall ? 240 : 220);
            const widgetHeight = widgetRef.current?.offsetHeight || (isVideoCall ? 150 : 54);

            const maxX = window.innerWidth - widgetWidth - 10;
            const maxY = window.innerHeight - widgetHeight - 10;

            const newX = Math.max(10, Math.min(maxX, posStartRef.current.x + dx));
            const newY = Math.max(10, Math.min(maxY, posStartRef.current.y + dy));

            setPosition({ x: newX, y: newY });
        };

        const handleMouseUp = () => {
            if (isDragging) {
                setIsDragging(false);
            }
        };

        if (isDragging) {
            window.addEventListener("mousemove", handleMouseMove);
            window.addEventListener("mouseup", handleMouseUp);
        }

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [isDragging, isVideoCall, position]);

    // Touch support for mobile dragging
    const handleTouchStart = (e) => {
        if (e.target.closest("button")) return;
        const touch = e.touches[0];
        setIsDragging(true);
        dragStartRef.current = { x: touch.clientX, y: touch.clientY };
        posStartRef.current = { ...position };
    };

    const handleTouchMove = (e) => {
        if (!isDragging) return;
        const touch = e.touches[0];
        const dx = touch.clientX - dragStartRef.current.x;
        const dy = touch.clientY - dragStartRef.current.y;

        const widgetWidth = widgetRef.current?.offsetWidth || 220;
        const widgetHeight = widgetRef.current?.offsetHeight || 150;

        const maxX = window.innerWidth - widgetWidth - 10;
        const maxY = window.innerHeight - widgetHeight - 10;

        setPosition({
            x: Math.max(10, Math.min(maxX, posStartRef.current.x + dx)),
            y: Math.max(10, Math.min(maxY, posStartRef.current.y + dy)),
        });
    };

    const handleTouchEnd = () => {
        setIsDragging(false);
    };

    const handleRestore = () => {
        dispatch(setMinimizedCall(false));
    };

    return (
        <div
            ref={widgetRef}
            className={`whatsapp-floating-call-widget ${isVideoCall ? "video-widget" : "audio-widget"} ${isDragging ? "dragging" : ""}`}
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
            }}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onDoubleClick={handleRestore}
            title="Drag to move • Double-click to expand call"
        >
            {isVideoCall ? (
                <div className="floating-video-container">
                    <RemoteVideo
                        peer={peer}
                        isScreenSharing={isRemoteScreenSharing}
                        isCameraEnabled={isRemoteCameraEnabled}
                    />
                    <div className="floating-local-preview">
                        <LocalVideo />
                    </div>

                    {/* Top Overlay Bar */}
                    <div className="floating-widget-header">
                        <div className="widget-peer-info">
                            <span className="widget-peer-name">{peerName}</span>
                            <span className="widget-timer">{formatCallDuration(duration)}</span>
                        </div>
                        <button
                            type="button"
                            className="widget-action-btn expand-btn"
                            onClick={handleRestore}
                            title="Expand Call Screen"
                            aria-label="Expand call screen"
                        >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                            </svg>
                        </button>
                    </div>

                    {/* Bottom Quick Controls */}
                    <div className="floating-widget-controls">
                        <button
                            type="button"
                            className={`widget-control-icon ${!isMicEnabled ? "off" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleMic();
                            }}
                            title={isMicEnabled ? "Mute Mic" : "Unmute Mic"}
                            aria-label={isMicEnabled ? "Mute mic" : "Unmute mic"}
                        >
                            {isMicEnabled ? (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.18 4.18L21 19.73 4.27 3z" />
                                </svg>
                            )}
                        </button>
                        <button
                            type="button"
                            className={`widget-control-icon ${!isCameraEnabled ? "off" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleCamera();
                            }}
                            title={isCameraEnabled ? "Turn Off Camera" : "Turn On Camera"}
                            aria-label={isCameraEnabled ? "Turn off camera" : "Turn on camera"}
                        >
                            {isCameraEnabled ? (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M21 6.5l-4 4V7a1 1 0 0 0-1-1H9.82l10.39 10.39 1.79 1.79L23 17.5v-11l-2 2zM3.27 2L2 3.27 4.73 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12c.21 0 .39-.08.55-.18l2.18 2.18L21 20.73 3.27 2zM5 16V8h1.73l8 8H5z" />
                                </svg>
                            )}
                        </button>
                        <button
                            type="button"
                            className="widget-control-icon end-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEndCall();
                            }}
                            title="End Call"
                            aria-label="End call"
                        >
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
                            </svg>
                        </button>
                    </div>
                </div>
            ) : (
                <div className="floating-audio-container">
                    <div className="audio-widget-left">
                        <span className="live-audio-pulse"></span>
                        <div className="audio-peer-meta">
                            <span className="audio-peer-name">{peerName}</span>
                            <span className="audio-timer">{formatCallDuration(duration)}</span>
                        </div>
                    </div>
                    <div className="audio-widget-actions">
                        <button
                            type="button"
                            className="widget-action-btn expand-btn"
                            onClick={handleRestore}
                            title="Expand Call Screen"
                            aria-label="Expand call screen"
                        >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                            </svg>
                        </button>
                        <button
                            type="button"
                            className="widget-action-btn end-call-small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEndCall();
                            }}
                            title="End Call"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MinimizedFloatingCallWidget;
