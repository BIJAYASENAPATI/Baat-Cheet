import { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setMinimizedGroupCall } from "../../store/slices/groupCallSlice";
import { selectGroupParticipantCount } from "../../store/selectors/groupCallSelectors";
import { useGroupCall } from "../../hooks/useGroupCall";
import { useAudioCallControls } from "../../hooks/useAudioCallControls";
import { subscribeGroupStreams } from "../../webrtc/groupCallSession";
import { GROUP_CALL_PHASES } from "../../webrtc/groupCallConstants";
import LocalVideo from "./LocalVideo";

const MinimizedFloatingGroupCallWidget = () => {
    const dispatch = useDispatch();
    const { groupCallState, toggleGroupMic, toggleGroupCamera } = useGroupCall();
    const { isSpeakerEnabled, toggleSpeaker } = useAudioCallControls();
    const participantCount = useSelector(selectGroupParticipantCount);

    if (
        !groupCallState.isMinimized ||
        groupCallState.phase === GROUP_CALL_PHASES.IDLE ||
        groupCallState.phase === GROUP_CALL_PHASES.ENDED ||
        groupCallState.phase === GROUP_CALL_PHASES.FAILED
    ) {
        return null;
    }

    const isVideoCall = Boolean(groupCallState.isVideoCall || groupCallState.isCameraEnabled);

    const [streams, setStreams] = useState({
        localStream: null,
        remoteStreams: new Map(),
    });

    const remoteVideoRef = useRef(null);

    useEffect(() => {
        const unsubscribe = subscribeGroupStreams((newStreams) => {
            setStreams(newStreams);
        });
        return () => unsubscribe();
    }, []);

    // Get first available remote stream
    const remoteStreamEntries = Array.from(streams.remoteStreams.values());
    const mainRemoteStream = remoteStreamEntries.length > 0 ? remoteStreamEntries[0] : null;

    useEffect(() => {
        if (remoteVideoRef.current && mainRemoteStream && isVideoCall) {
            remoteVideoRef.current.srcObject = mainRemoteStream;
            remoteVideoRef.current.play().catch((err) => {
                if (err.name !== "AbortError") {
                    console.warn("Mini group remote video play error:", err);
                }
            });
        }
    }, [mainRemoteStream, isVideoCall]);

    const [position, setPosition] = useState(() => ({
        x: Math.max(10, window.innerWidth - (isVideoCall ? 240 : 260)),
        y: 20,
    }));
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const posStartRef = useRef({ x: 0, y: 0 });
    const widgetRef = useRef(null);

    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        const handleResize = () => {
            const widgetWidth = widgetRef.current?.offsetWidth || (isVideoCall ? 220 : 240);
            const widgetHeight = widgetRef.current?.offsetHeight || (isVideoCall ? 140 : 50);
            const maxX = Math.max(10, window.innerWidth - widgetWidth - 10);
            const maxY = Math.max(10, window.innerHeight - widgetHeight - 10);
            setPosition((prev) => ({
                x: Math.max(10, Math.min(maxX, prev.x)),
                y: Math.max(10, Math.min(maxY, prev.y)),
            }));
        };
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, [isVideoCall]);

    useEffect(() => {
        const startTime = groupCallState.startedAt || groupCallState.joinedAt;
        if (!startTime) {
            setElapsedSeconds(0);
            return;
        }
        const updateTimer = () => {
            const secs = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
            setElapsedSeconds(secs);
        };
        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [groupCallState.startedAt, groupCallState.joinedAt]);

    const formatTimer = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    };

    const handleMouseDown = (e) => {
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

            const widgetWidth = widgetRef.current?.offsetWidth || (isVideoCall ? 220 : 240);
            const widgetHeight = widgetRef.current?.offsetHeight || (isVideoCall ? 140 : 50);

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

        const widgetWidth = widgetRef.current?.offsetWidth || (isVideoCall ? 220 : 240);
        const widgetHeight = widgetRef.current?.offsetHeight || (isVideoCall ? 140 : 50);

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
        dispatch(setMinimizedGroupCall(false));
    };

    return (
        <div
            ref={widgetRef}
            className={`whatsapp-floating-call-widget group-floating-widget ${isVideoCall ? "video-widget" : "audio-widget"} ${isDragging ? "dragging" : ""}`}
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
            }}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onDoubleClick={handleRestore}
            title="Drag to move • Double-click to open call screen"
        >
            {isVideoCall ? (
                <div className="floating-video-container">
                    {mainRemoteStream ? (
                        <video
                            ref={remoteVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="remote-video-element"
                        />
                    ) : (
                        <LocalVideo />
                    )}

                    {mainRemoteStream && (
                        <div className="floating-local-preview">
                            <LocalVideo />
                        </div>
                    )}

                    {/* Top Overlay Bar */}
                    <div className="floating-widget-header">
                        <div className="widget-peer-info">
                            <span className="widget-peer-name">👥 Group ({participantCount})</span>
                            <span className="widget-timer">{formatTimer(elapsedSeconds)}</span>
                        </div>
                        <button
                            type="button"
                            className="widget-action-btn expand-btn"
                            onClick={handleRestore}
                            title="Expand Call Screen"
                            aria-label="Expand call screen"
                        >
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                            </svg>
                        </button>
                    </div>

                    {/* Bottom Quick Controls */}
                    <div className="floating-widget-controls">
                        <button
                            type="button"
                            className={`widget-control-icon ${!groupCallState.isMicEnabled ? "off" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleGroupMic();
                            }}
                            title={groupCallState.isMicEnabled ? "Mute Mic" : "Unmute Mic"}
                            aria-label={groupCallState.isMicEnabled ? "Mute mic" : "Unmute mic"}
                        >
                            {groupCallState.isMicEnabled ? (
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
                            className={`widget-control-icon ${!groupCallState.isCameraEnabled ? "off" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleGroupCamera();
                            }}
                            title={groupCallState.isCameraEnabled ? "Turn Off Camera" : "Turn On Camera"}
                            aria-label={groupCallState.isCameraEnabled ? "Turn off camera" : "Turn on camera"}
                        >
                            {groupCallState.isCameraEnabled ? (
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
                            className={`widget-control-icon ${isSpeakerEnabled ? "speaker-active" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleSpeaker();
                            }}
                            title={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                            aria-label={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                        >
                            {isSpeakerEnabled ? (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="floating-audio-container">
                    <div className="audio-widget-left">
                        <span className="live-audio-pulse"></span>
                        <div className="audio-peer-meta">
                            <span className="audio-peer-name">👥 Group Call ({participantCount})</span>
                            <span className="audio-timer">{formatTimer(elapsedSeconds)}</span>
                        </div>
                    </div>

                    <div className="audio-widget-actions">
                        {/* Mic Toggle */}
                        <button
                            type="button"
                            className={`widget-control-icon ${!groupCallState.isMicEnabled ? "off" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleGroupMic();
                            }}
                            title={groupCallState.isMicEnabled ? "Mute Mic" : "Unmute Mic"}
                            aria-label={groupCallState.isMicEnabled ? "Mute mic" : "Unmute mic"}
                        >
                            {groupCallState.isMicEnabled ? (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.18 4.18L21 19.73 4.27 3z" />
                                </svg>
                            )}
                        </button>

                        {/* Speaker Toggle */}
                        <button
                            type="button"
                            className={`widget-control-icon ${isSpeakerEnabled ? "speaker-active" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleSpeaker();
                            }}
                            title={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                            aria-label={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                        >
                            {isSpeakerEnabled ? (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                                </svg>
                            )}
                        </button>

                        {/* Expand Button */}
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
                </div>
            )}
        </div>
    );
};

export default MinimizedFloatingGroupCallWidget;
