import { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useVideoCallControls } from "../../hooks/useVideoCallControls";
import { useAudioCallControls } from "../../hooks/useAudioCallControls";
import { useScreenShare } from "../../hooks/useScreenShare";
import {
    useCallDuration,
    formatCallDuration,
} from "../../hooks/useCallDuration";
import { setMinimizedCall, setCallError } from "../../store/slices/callSlice";
import RemoteVideo from "./RemoteVideo";
import LocalVideo from "./LocalVideo";

const ActiveVideoCallPanel = ({ onEndCall }) => {
    const dispatch = useDispatch();
    const {
        call,
        connectedAt,
        isRemoteMicEnabled,
        isRemoteCameraEnabled,
        isRemoteScreenSharing,
        isScreenSharing,
        screenShareError,
        error,
    } = useSelector((state) => state.call);

    const { isMicEnabled, isCameraEnabled, toggleMic, toggleCamera } =
        useVideoCallControls();
    const { isSpeakerEnabled, toggleSpeaker } = useAudioCallControls();
    const { isStarting, toggleScreenShare, dismissScreenShareError } = useScreenShare();
    const duration = useCallDuration(connectedAt);

    // Auto-dismiss screen share error after 5 seconds (only shown to the local user who initiated)
    useEffect(() => {
        if (!screenShareError) return;

        const timer = setTimeout(() => {
            dismissScreenShareError();
        }, 5000);

        return () => clearTimeout(timer);
    }, [screenShareError, dismissScreenShareError]);

    const peer = call?.recipient || call?.caller;
    const peerName = peer?.display_name || peer?.phone_number || "User";

    // View Swapping & Dragging State
    const [isSwapped, setIsSwapped] = useState(false);
    const [pipPos, setPipPos] = useState(null);
    const [isDraggingPip, setIsDraggingPip] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const posStartRef = useRef({ x: 0, y: 0 });
    const latestPosRef = useRef({ x: 0, y: 0 });
    const hasDraggedRef = useRef(false);
    const viewportRef = useRef(null);
    const pipRef = useRef(null);

    const handleMinimize = () => {
        dispatch(setMinimizedCall(true));
    };

    const snapToCorner = (currX, currY) => {
        const vpW = viewportRef.current?.clientWidth || window.innerWidth;
        const vpH = viewportRef.current?.clientHeight || window.innerHeight;
        const pipW = pipRef.current?.clientWidth || 120;
        const pipH = pipRef.current?.clientHeight || 175;

        const minX = 16;
        const maxX = Math.max(minX, vpW - pipW - 16);
        const minY = 65; // Safe margin below header chip
        const maxY = Math.max(minY, vpH - pipH - 90); // Safe margin above bottom controls

        const finalX = currX < (minX + maxX) / 2 ? minX : maxX;
        const finalY = currY < (minY + maxY) / 2 ? minY : maxY;

        return { x: finalX, y: finalY };
    };

    const handlePipMouseDown = (e) => {
        if (e.button !== 0) return;
        hasDraggedRef.current = false;
        dragStartRef.current = { x: e.clientX, y: e.clientY };

        const pipRect = pipRef.current?.getBoundingClientRect();
        const viewportRect = viewportRef.current?.getBoundingClientRect() || { left: 0, top: 0 };

        const initialPos = {
            x: pipRect ? pipRect.left - viewportRect.left : 16,
            y: pipRect ? pipRect.top - viewportRect.top : 65,
        };
        posStartRef.current = initialPos;
        latestPosRef.current = initialPos;

        const handleMouseMove = (me) => {
            const dx = me.clientX - dragStartRef.current.x;
            const dy = me.clientY - dragStartRef.current.y;

            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                hasDraggedRef.current = true;
                setIsDraggingPip(true);
            }

            if (hasDraggedRef.current) {
                const vpW = viewportRef.current?.clientWidth || window.innerWidth;
                const vpH = viewportRef.current?.clientHeight || window.innerHeight;
                const pipW = pipRef.current?.clientWidth || 120;
                const pipH = pipRef.current?.clientHeight || 175;

                const minX = 16;
                const maxX = Math.max(minX, vpW - pipW - 16);
                const minY = 65;
                const maxY = Math.max(minY, vpH - pipH - 90);

                const newX = Math.max(minX, Math.min(maxX, posStartRef.current.x + dx));
                const newY = Math.max(minY, Math.min(maxY, posStartRef.current.y + dy));

                latestPosRef.current = { x: newX, y: newY };
                setPipPos({ x: newX, y: newY });
            }
        };

        const handleMouseUp = () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
            setIsDraggingPip(false);

            if (!hasDraggedRef.current) {
                setIsSwapped((prev) => !prev);
            } else {
                const snapped = snapToCorner(latestPosRef.current.x, latestPosRef.current.y);
                setPipPos(snapped);
            }
        };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
    };

    const handlePipTouchStart = (e) => {
        const touch = e.touches[0];
        hasDraggedRef.current = false;
        dragStartRef.current = { x: touch.clientX, y: touch.clientY };

        const pipRect = pipRef.current?.getBoundingClientRect();
        const viewportRect = viewportRef.current?.getBoundingClientRect() || { left: 0, top: 0 };

        const initialPos = {
            x: pipRect ? pipRect.left - viewportRect.left : 16,
            y: pipRect ? pipRect.top - viewportRect.top : 65,
        };
        posStartRef.current = initialPos;
        latestPosRef.current = initialPos;

        const handleTouchMove = (te) => {
            const t = te.touches[0];
            const dx = t.clientX - dragStartRef.current.x;
            const dy = t.clientY - dragStartRef.current.y;

            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                hasDraggedRef.current = true;
                setIsDraggingPip(true);
            }

            if (hasDraggedRef.current) {
                const vpW = viewportRef.current?.clientWidth || window.innerWidth;
                const vpH = viewportRef.current?.clientHeight || window.innerHeight;
                const pipW = pipRef.current?.clientWidth || 120;
                const pipH = pipRef.current?.clientHeight || 175;

                const minX = 16;
                const maxX = Math.max(minX, vpW - pipW - 16);
                const minY = 65;
                const maxY = Math.max(minY, vpH - pipH - 90);

                const newX = Math.max(minX, Math.min(maxX, posStartRef.current.x + dx));
                const newY = Math.max(minY, Math.min(maxY, posStartRef.current.y + dy));

                latestPosRef.current = { x: newX, y: newY };
                setPipPos({ x: newX, y: newY });
            }
        };

        const handleTouchEnd = () => {
            window.removeEventListener("touchmove", handleTouchMove);
            window.removeEventListener("touchend", handleTouchEnd);
            setIsDraggingPip(false);

            if (!hasDraggedRef.current) {
                setIsSwapped((prev) => !prev);
            } else {
                const snapped = snapToCorner(latestPosRef.current.x, latestPosRef.current.y);
                setPipPos(snapped);
            }
        };

        window.addEventListener("touchmove", handleTouchMove);
        window.addEventListener("touchend", handleTouchEnd);
    };

    return (
        <div className="call-overlay video-call-overlay">
            <section
                className="active-video-call-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Active video call"
            >
                <div className="video-viewport" ref={viewportRef}>
                    {/* Main Full-Screen Video Stream */}
                    <div className="main-video-feed">
                        {isSwapped ? (
                            <LocalVideo />
                        ) : (
                            <RemoteVideo
                                peer={peer}
                                isScreenSharing={isRemoteScreenSharing}
                                isCameraEnabled={isRemoteCameraEnabled}
                            />
                        )}
                    </div>

                    {/* Floating Draggable Corner PiP Box */}
                    <div
                        ref={pipRef}
                        className={`pip-video-container ${isDraggingPip ? "dragging" : ""}`}
                        style={
                            pipPos
                                ? { left: `${pipPos.x}px`, top: `${pipPos.y}px`, right: "auto" }
                                : {}
                        }
                        onMouseDown={handlePipMouseDown}
                        onTouchStart={handlePipTouchStart}
                        title="Click to swap view • Drag to move"
                    >
                        {isSwapped ? (
                            <RemoteVideo
                                peer={peer}
                                isScreenSharing={isRemoteScreenSharing}
                                isCameraEnabled={isRemoteCameraEnabled}
                            />
                        ) : (
                            <LocalVideo />
                        )}
                    </div>

                    <div className="video-header-info">
                        <div className="peer-info-chip">
                            <button
                                type="button"
                                className="whatsapp-icon-btn min-btn"
                                onClick={handleMinimize}
                                title="Minimize Call"
                                style={{ width: "32px", height: "32px", background: "transparent" }}
                            >
                                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                    <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
                                </svg>
                            </button>
                            <span className="peer-name">{peerName}</span>
                            <span className="call-duration-badge">
                                {formatCallDuration(duration)}
                            </span>
                        </div>

                        {isRemoteScreenSharing && (
                            <div className="screen-share-indicator">
                                🖥️ {peerName} is sharing their screen
                            </div>
                        )}

                        {isScreenSharing && (
                            <div className="local-screen-share-indicator">
                                🖥️ You are sharing your screen
                            </div>
                        )}

                        {screenShareError && (
                            <div className="call-error screen-share-error-chip">
                                <span>{screenShareError}</span>
                                <button
                                    type="button"
                                    className="dismiss-error-btn"
                                    onClick={dismissScreenShareError}
                                    aria-label="Dismiss error"
                                    title="Dismiss message"
                                >
                                    ✕
                                </button>
                            </div>
                        )}

                        {error && (
                            <div className="call-error screen-share-error-chip">
                                <span>{error}</span>
                                <button
                                    type="button"
                                    className="dismiss-error-btn"
                                    onClick={() => dispatch(setCallError(null))}
                                    aria-label="Dismiss error"
                                    title="Dismiss message"
                                >
                                    ✕
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="active-video-controls">
                    <button
                        type="button"
                        className={`call-control-btn ${
                            !isMicEnabled ? "muted" : ""
                        }`}
                        onClick={toggleMic}
                        aria-pressed={!isMicEnabled}
                        aria-label={
                            isMicEnabled
                                ? "Mute microphone"
                                : "Unmute microphone"
                        }
                        title={isMicEnabled ? "Mute mic" : "Unmute mic"}
                    >
                        {isMicEnabled ? (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.18 4.18L21 19.73 4.27 3z" />
                            </svg>
                        )}
                    </button>

                    <button
                        type="button"
                        className={`call-control-btn ${
                            isSpeakerEnabled ? "speaker-active" : ""
                        }`}
                        onClick={toggleSpeaker}
                        aria-pressed={isSpeakerEnabled}
                        aria-label={
                            isSpeakerEnabled
                                ? "Speaker ON (Loudspeaker Active)"
                                : "Speaker OFF (Normal Volume)"
                        }
                        title={
                            isSpeakerEnabled
                                ? "Speaker ON (Loudspeaker Active)"
                                : "Speaker OFF (Normal Volume)"
                        }
                    >
                        {isSpeakerEnabled ? (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                            </svg>
                        )}
                    </button>

                    <button
                        type="button"
                        className={`call-control-btn ${
                            !isCameraEnabled ? "muted" : ""
                        }`}
                        onClick={toggleCamera}
                        aria-pressed={!isCameraEnabled}
                        aria-label={
                            isCameraEnabled ? "Turn off camera" : "Turn on camera"
                        }
                        title={isCameraEnabled ? "Turn off camera" : "Turn on camera"}
                    >
                        {isCameraEnabled ? (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                <path d="M21 6.5l-4 4V7a1 1 0 0 0-1-1H9.82l10.39 10.39 1.79 1.79L23 17.5v-11l-2 2zM3.27 2L2 3.27 4.73 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12c.21 0 .39-.08.55-.18l2.18 2.18L21 20.73 3.27 2zM5 16V8h1.73l8 8H5z" />
                            </svg>
                        )}
                    </button>

                    <button
                        type="button"
                        className={`call-control-btn ${
                            isScreenSharing ? "sharing" : ""
                        }`}
                        disabled={isStarting}
                        onClick={() => toggleScreenShare({ includeAudio: true })}
                        aria-pressed={isScreenSharing}
                        aria-label={
                            isStarting
                                ? "Selecting screen"
                                : isScreenSharing
                                ? "Stop sharing screen"
                                : "Share screen"
                        }
                        title={
                            isStarting
                                ? "Selecting screen..."
                                : isScreenSharing
                                ? "Stop sharing screen"
                                : "Share screen"
                        }
                    >
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                            <path d="M20 18c1.1 0 1.99-.9 1.99-2L22 5c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2H0c0 1.1.9 2 2 2h20c1.1 0 2-.9 2-2h-4zM4 5h16v11H4V5z" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        className="call-end-btn"
                        onClick={onEndCall}
                        aria-label="End call"
                        title="End call"
                    >
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                            <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
                        </svg>
                    </button>
                </div>
            </section>
        </div>
    );
};

export default ActiveVideoCallPanel;