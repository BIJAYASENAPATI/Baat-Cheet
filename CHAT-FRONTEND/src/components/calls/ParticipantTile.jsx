import { useEffect, useRef, useState } from "react";
import { GROUP_PEER_STATES } from "../../webrtc/groupCallConstants";

const ParticipantTile = ({ participant, stream }) => {
    const videoRef = useRef(null);
    const audioRef = useRef(null);
    const [hasVideo, setHasVideo] = useState(false);

    useEffect(() => {
        if (!stream) {
            setHasVideo(false);
            return;
        }

        const updateTracks = () => {
            const videoTracks = stream.getVideoTracks();
            setHasVideo(videoTracks.length > 0 && videoTracks.some((t) => t.enabled));
        };

        updateTracks();
        stream.addEventListener("addtrack", updateTracks);
        stream.addEventListener("removetrack", updateTracks);

        return () => {
            stream.removeEventListener("addtrack", updateTracks);
            stream.removeEventListener("removetrack", updateTracks);
        };
    }, [stream]);

    useEffect(() => {
        if (audioRef.current && stream) {
            audioRef.current.srcObject = stream;
            stream.getAudioTracks().forEach((t) => {
                t.enabled = true;
            });
            const playPromise = audioRef.current.play();
            if (playPromise !== undefined) {
                playPromise.catch((err) => {
                    if (err.name === "AbortError") return;
                    const handleUserGesture = () => {
                        audioRef.current?.play().catch(() => {});
                        window.removeEventListener("click", handleUserGesture);
                        window.removeEventListener("keydown", handleUserGesture);
                    };
                    window.addEventListener("click", handleUserGesture, { once: true });
                    window.addEventListener("keydown", handleUserGesture, { once: true });
                });
            }
        }
    }, [stream]);

    useEffect(() => {
        if (videoRef.current && stream && hasVideo) {
            videoRef.current.srcObject = stream;
            const playPromise = videoRef.current.play();
            if (playPromise !== undefined) {
                playPromise.catch((err) => {
                    if (err.name !== "AbortError") {
                        console.warn("Remote group video play notice:", err);
                    }
                });
            }
        }
    }, [stream, hasVideo]);

    const displayName =
        participant?.display_name ||
        participant?.phone_number ||
        participant?.userId ||
        "Participant";

    const phone =
        participant?.phone_number ||
        (participant?.display_name && participant?.userId ? participant?.userId : null);

    const connectionState = participant?.connectionState || GROUP_PEER_STATES.NEW;
    const isMuted = participant?.isMicEnabled === false;

    const getInitial = (name) => {
        const cleaned = String(name || "U").replace(/^\+/, "").trim();
        return cleaned.charAt(0).toUpperCase() || "U";
    };

    let statusChipLabel = null;
    if (
        (connectionState === GROUP_PEER_STATES.NEW ||
            connectionState === GROUP_PEER_STATES.CONNECTING) &&
        !stream
    ) {
        statusChipLabel = "Calling...";
    } else if (connectionState === GROUP_PEER_STATES.FAILED) {
        statusChipLabel = "Failed";
    } else if (connectionState === GROUP_PEER_STATES.DISCONNECTED) {
        statusChipLabel = "Disconnected";
    }

    return (
        <div className={`group-tile remote-tile ${!hasVideo ? "audio-tile" : "video-tile"}`} data-userid={participant?.userId}>
            <audio ref={audioRef} autoPlay playsInline controls={false} style={{ display: "none" }} />
            {stream && hasVideo ? (
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="remote-group-video"
                />
            ) : (
                <div className="remote-video-off-placeholder">
                    <div className="call-avatar large">
                        {participant?.avatar_url ? (
                            <img src={participant.avatar_url} alt="" />
                        ) : (
                            <span>{getInitial(displayName)}</span>
                        )}
                    </div>
                    <div className="participant-card-details">
                        <span className="participant-card-name">{displayName}</span>
                        {phone && displayName !== phone && (
                            <span className="participant-card-phone">{phone}</span>
                        )}
                    </div>
                    {statusChipLabel && (
                        <span className="peer-status-chip">{statusChipLabel}</span>
                    )}
                </div>
            )}

            {hasVideo ? (
                <div className="tile-user-label">
                    <span>{displayName}</span>
                    {isMuted && <span className="muted-icon" title="Muted">🔇</span>}
                </div>
            ) : isMuted ? (
                <div className="tile-user-label mic-only" title="Muted">
                    <span>🔇</span>
                </div>
            ) : null}
        </div>
    );
};

export default ParticipantTile;
