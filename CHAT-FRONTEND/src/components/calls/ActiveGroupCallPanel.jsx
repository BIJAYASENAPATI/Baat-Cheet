import { useEffect, useState, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useGroupCall } from "../../hooks/useGroupCall";
import { useAudioCallControls } from "../../hooks/useAudioCallControls";
import { useGroupScreenShare } from "../../hooks/useGroupScreenShare";
import { setMinimizedGroupCall, setGroupCallError } from "../../store/slices/groupCallSlice";
import {
    selectGroupParticipants,
    selectGroupParticipantCount,
} from "../../store/selectors/groupCallSelectors";
import { subscribeGroupStreams } from "../../webrtc/groupCallSession";
import { GROUP_CALL_PHASES } from "../../webrtc/groupCallConstants";
import LocalVideo from "./LocalVideo";
import ParticipantTile from "./ParticipantTile";

const ActiveGroupCallPanel = () => {
    const dispatch = useDispatch();
    const {
        groupCallState,
        toggleGroupMic,
        toggleGroupCamera,
        leaveGroupCall,
    } = useGroupCall();

    const { isSpeakerEnabled, toggleSpeaker } = useAudioCallControls();
    const { isScreenSharing, isStarting, toggleGroupScreenShare } = useGroupScreenShare();
    const currentUser = useSelector((state) => state.auth?.user);
    const isVideoCall = Boolean(groupCallState.isVideoCall || groupCallState.isCameraEnabled);
    const participants = useSelector(selectGroupParticipants);
    const participantCount = useSelector(selectGroupParticipantCount);

    // Auto-dismiss group call error after 5 seconds
    useEffect(() => {
        if (!groupCallState.error) return;

        const timer = setTimeout(() => {
            dispatch(setGroupCallError(null));
        }, 5000);

        return () => clearTimeout(timer);
    }, [groupCallState.error, dispatch]);

    const [streams, setStreams] = useState({
        localStream: null,
        remoteStreams: new Map(),
    });
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    // View Swapping State
    const [isSwapped, setIsSwapped] = useState(false);

    // Draggable Floating PiP state
    const [pipPos, setPipPos] = useState(null);
    const [isDraggingPip, setIsDraggingPip] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
    const posStartRef = useRef({ x: 0, y: 0 });
    const latestPosRef = useRef({ x: 0, y: 0 });
    const hasDraggedRef = useRef(false);
    const viewportRef = useRef(null);
    const pipRef = useRef(null);

    useEffect(() => {
        const unsubscribe = subscribeGroupStreams((newStreams) => {
            setStreams(newStreams);
        });
        return () => unsubscribe();
    }, []);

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

    const getInitial = (name) => {
        const cleaned = String(name || "U").replace(/^\+/, "").trim();
        return cleaned.charAt(0).toUpperCase() || "U";
    };

    const snapToCorner = (currX, currY) => {
        const vpW = viewportRef.current?.clientWidth || window.innerWidth;
        const vpH = viewportRef.current?.clientHeight || window.innerHeight;
        const pipW = pipRef.current?.clientWidth || 120;
        const pipH = pipRef.current?.clientHeight || 160;

        const minX = 16;
        const maxX = Math.max(minX, vpW - pipW - 16);
        const minY = 65;
        const maxY = Math.max(minY, vpH - pipH - 95);

        const targetX = currX < (minX + maxX) / 2 ? minX : maxX;
        const targetY = currY < (minY + maxY) / 2 ? minY : maxY;

        return { x: targetX, y: targetY };
    };

    const handlePipMouseDown = (e) => {
        if (e.button !== 0) return;
        hasDraggedRef.current = false;
        dragStartRef.current = { x: e.clientX, y: e.clientY };

        const pipRect = pipRef.current?.getBoundingClientRect();
        const viewportRect = viewportRef.current?.getBoundingClientRect() || { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

        const initialPos = {
            x: pipRect ? pipRect.left - viewportRect.left : viewportRect.width - 136,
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
                const pipH = pipRef.current?.clientHeight || 160;

                const minX = 16;
                const maxX = Math.max(minX, vpW - pipW - 16);
                const minY = 65;
                const maxY = Math.max(minY, vpH - pipH - 95);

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
                // Clicked without dragging: Toggle/Swap views!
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
        const viewportRect = viewportRef.current?.getBoundingClientRect() || { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

        const initialPos = {
            x: pipRect ? pipRect.left - viewportRect.left : viewportRect.width - 136,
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
                const pipH = pipRef.current?.clientHeight || 160;

                const minX = 16;
                const maxX = Math.max(minX, vpW - pipW - 16);
                const minY = 65;
                const maxY = Math.max(minY, vpH - pipH - 95);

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
                // Tapped without dragging: Toggle/Swap views!
                setIsSwapped((prev) => !prev);
            } else {
                const snapped = snapToCorner(latestPosRef.current.x, latestPosRef.current.y);
                setPipPos(snapped);
            }
        };

        window.addEventListener("touchmove", handleTouchMove);
        window.addEventListener("touchend", handleTouchEnd);
    };

    if (
        groupCallState.phase === GROUP_CALL_PHASES.IDLE ||
        groupCallState.phase === GROUP_CALL_PHASES.ENDED
    ) {
        return null;
    }

    const hasRemoteParticipants = participants.length > 0;
    const primaryRemoteParticipant = participants[0];
    const primaryRemoteStream = primaryRemoteParticipant ? streams.remoteStreams.get(primaryRemoteParticipant.userId) : null;

    const renderLocalTile = (isMainView = true) => {
        if (!isMainView) {
            return (
                <div className="pip-tile-content">
                    {groupCallState.isCameraEnabled ? (
                        <LocalVideo />
                    ) : (
                        <div className="pip-video-off-placeholder">
                            <div className="call-avatar">
                                {currentUser?.avatar_url ? (
                                    <img src={currentUser.avatar_url} alt="" />
                                ) : (
                                    <span>{getInitial(currentUser?.display_name || "You")}</span>
                                )}
                            </div>
                        </div>
                    )}
                    <div className="pip-user-label">
                        <span>You</span>
                        {!groupCallState.isMicEnabled && <span className="pip-muted-icon">🔇</span>}
                    </div>
                </div>
            );
        }

        return (
            <div className={`group-tile local-tile main-full-tile ${!groupCallState.isCameraEnabled ? "audio-tile" : "video-tile"}`}>
                {groupCallState.isCameraEnabled ? (
                    <LocalVideo />
                ) : (
                    <div className="remote-video-off-placeholder">
                        <div className="call-avatar large">
                            {currentUser?.avatar_url ? (
                                <img src={currentUser.avatar_url} alt="" />
                            ) : (
                                <span>{getInitial(currentUser?.display_name || "You")}</span>
                            )}
                        </div>
                        <div className="participant-card-details">
                            <span className="participant-card-name">
                                {currentUser?.display_name || "You"} (You)
                            </span>
                            {currentUser?.phone_number && (
                                <span className="participant-card-phone">
                                    {currentUser.phone_number}
                                </span>
                            )}
                        </div>
                    </div>
                )}
                <div className="tile-user-label">
                    <span>You</span>
                    {!groupCallState.isMicEnabled && <span className="muted-icon" title="Muted">🔇</span>}
                </div>
            </div>
        );
    };

    return (
        <div className="call-overlay video-call-overlay">
            <section
                className="active-group-call-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Active group call"
                ref={viewportRef}
            >
                <div className="group-call-header">
                    <div className="group-info-chip">
                        <button
                            type="button"
                            className="chip-minimize-btn"
                            onClick={() => dispatch(setMinimizedGroupCall(true))}
                            title="Minimize Call"
                            aria-label="Minimize call"
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z" />
                            </svg>
                        </button>
                        <span>👥 Group Call</span>
                        <span className="participant-count-badge">
                            {participantCount} {participantCount === 1 ? "person" : "people"}
                        </span>
                        {groupCallState.joinedAt && (
                            <span className="call-duration-badge">
                                {formatTimer(elapsedSeconds)}
                            </span>
                        )}
                    </div>

                    {groupCallState.phase === GROUP_CALL_PHASES.JOINING && (
                        <span className="joining-status">Joining room...</span>
                    )}
                </div>

                {groupCallState.error && (
                    <div className="call-error screen-share-error-chip">
                        <span>{groupCallState.error}</span>
                        <button
                            type="button"
                            className="dismiss-error-btn"
                            onClick={() => dispatch(setGroupCallError(null))}
                            aria-label="Dismiss error"
                            title="Dismiss message"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* Main Viewport Container */}
                <div className="group-call-viewport-content">
                    {hasRemoteParticipants ? (
                        isSwapped ? (
                            /* Swapped: Local User in Main Screen */
                            <div className="group-call-grid single-user-grid">
                                {renderLocalTile(true)}
                            </div>
                        ) : (
                            /* Default: Remote Participants in Main Grid */
                            <div className={`group-call-grid remote-only-grid remote-count-${Math.min(participants.length, 4)}`}>
                                {participants.map((p) => {
                                    const remoteStream = streams.remoteStreams.get(p.userId);
                                    return (
                                        <ParticipantTile
                                            key={p.userId}
                                            participant={p}
                                            stream={remoteStream}
                                        />
                                    );
                                })}
                            </div>
                        )
                    ) : (
                        /* Main Center View when alone/joining */
                        <div className="group-call-grid single-user-grid">
                            {renderLocalTile(true)}
                        </div>
                    )}
                </div>

                {/* Floating Draggable Corner PiP Box when remote users exist */}
                {hasRemoteParticipants && (
                    <div
                        ref={pipRef}
                        className={`floating-group-local-pip ${isDraggingPip ? "dragging" : ""}`}
                        style={
                            pipPos
                                ? { left: `${pipPos.x}px`, top: `${pipPos.y}px`, right: "auto" }
                                : {}
                        }
                        onMouseDown={handlePipMouseDown}
                        onTouchStart={handlePipTouchStart}
                        onDragStart={(e) => e.preventDefault()}
                        title="Click to swap view • Drag to move"
                    >
                        {isSwapped ? (
                            /* Swapped: Remote Participant in Floating PiP */
                            <ParticipantTile
                                participant={primaryRemoteParticipant}
                                stream={primaryRemoteStream}
                            />
                        ) : (
                            /* Default: Local User in Floating PiP */
                            renderLocalTile(false)
                        )}
                    </div>
                )}

                {/* Bottom Control Bar */}
                <div className="active-video-controls">
                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className={`call-control-btn ${!groupCallState.isMicEnabled ? "muted" : ""}`}
                            onClick={toggleGroupMic}
                            aria-label={groupCallState.isMicEnabled ? "Mute microphone" : "Unmute microphone"}
                            title={groupCallState.isMicEnabled ? "Mute mic" : "Unmute mic"}
                        >
                            {groupCallState.isMicEnabled ? (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.27-1.48.42-2.31.42-3.01 0-5.45-2.22-5.45-5H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c1.37-.2 2.62-.84 3.6-1.75l3.13 3.13L21 17.83 4.27 3z" />
                                </svg>
                            )}
                        </button>
                        <span>{groupCallState.isMicEnabled ? "Mute" : "Unmute"}</span>
                    </div>

                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className={`call-control-btn ${isSpeakerEnabled ? "speaker-active" : ""}`}
                            onClick={toggleSpeaker}
                            aria-label={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                            title={isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}
                        >
                            {isSpeakerEnabled ? (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                                </svg>
                            )}
                        </button>
                        <span>{isSpeakerEnabled ? "Speaker ON" : "Speaker OFF"}</span>
                    </div>

                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className={`call-control-btn ${!groupCallState.isCameraEnabled ? "muted" : ""}`}
                            onClick={toggleGroupCamera}
                            aria-label={groupCallState.isCameraEnabled ? "Turn off camera" : "Turn on camera"}
                            title={groupCallState.isCameraEnabled ? "Camera off" : "Camera on"}
                        >
                            {groupCallState.isCameraEnabled ? (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M21 6.5l-4 4V7a1 1 0 0 0-1-1H9.82l10.83 10.83c.22-.24.35-.57.35-.93v-3.5l4 4v-9.9zM3.27 2L2 3.27 4.73 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12c.36 0 .69-.13.93-.35l3.8 3.8L22 20.27 3.27 2zM15 16H5V8h.73l8 8H15z" />
                                </svg>
                            )}
                        </button>
                        <span>{groupCallState.isCameraEnabled ? "Camera" : "Cam Off"}</span>
                    </div>

                    {isVideoCall && (
                        <div className="whatsapp-control-item">
                            <button
                                type="button"
                                className={`call-control-btn ${isScreenSharing ? "active-share" : ""}`}
                                onClick={toggleGroupScreenShare}
                                disabled={isStarting}
                                aria-label={isScreenSharing ? "Stop sharing screen" : "Share screen"}
                                title={isScreenSharing ? "Stop sharing" : "Share screen"}
                            >
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                    <path d="M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.11-.9-2-2-2H4c-1.11 0-2 .89-2 2v10c0 1.1.89 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z" />
                                </svg>
                            </button>
                            <span>{isScreenSharing ? "Stop Share" : "Share"}</span>
                        </div>
                    )}

                    <div className="whatsapp-control-item">
                        <button
                            type="button"
                            className="call-end-btn"
                            onClick={leaveGroupCall}
                            aria-label="Leave group call"
                            title="Leave call"
                        >
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />
                            </svg>
                        </button>
                        <span>Leave</span>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default ActiveGroupCallPanel;
