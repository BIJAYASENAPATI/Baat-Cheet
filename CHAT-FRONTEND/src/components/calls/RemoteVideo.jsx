import { useEffect, useRef, useState } from "react";
import {
    getCallRemoteStream,
    subscribeRemoteStream,
} from "../../webrtc/callSession";

const RemoteVideo = ({
    peer,
    isScreenSharing = false,
    isCameraEnabled = true,
}) => {
    const videoRef = useRef(null);
    const [stream, setStream] = useState(() => getCallRemoteStream());

    useEffect(() => {
        return subscribeRemoteStream(setStream);
    }, []);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        if (video.srcObject !== stream) {
            video.srcObject = stream || null;
        }
        if (stream) {
            const playPromise = video.play();
            if (playPromise !== undefined) {
                playPromise.catch((err) => {
                    if (err.name !== "AbortError") {
                        console.warn("Remote video playback notice:", err);
                    }
                });
            }
        }
    }, [stream, isScreenSharing, isCameraEnabled]);

    const peerName = peer?.display_name || peer?.phone_number || "User";
    const getInitial = (name) =>
        String(name || "U")
            .trim()
            .charAt(0)
            .toUpperCase();

    const hasVideoTracks = Boolean(
        stream &&
        stream.getVideoTracks().length > 0 &&
        stream.getVideoTracks().some((t) => t.enabled)
    );

    const shouldShowVideo =
        Boolean(stream) && (isScreenSharing || hasVideoTracks || isCameraEnabled);

    return (
        <div className="remote-video-container">
            {shouldShowVideo ? (
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`remote-video-element ${
                        isScreenSharing ? "screen-share-video" : "camera-video"
                    }`}
                />
            ) : (
                <div className="remote-video-off-placeholder">
                    <div className="call-avatar large">
                        {peer?.avatar_url ? (
                            <img src={peer.avatar_url} alt="" />
                        ) : (
                            <span>{getInitial(peerName)}</span>
                        )}
                    </div>
                    <p className="camera-off-label">{peerName}'s camera is off</p>
                </div>
            )}
        </div>
    );
};

export default RemoteVideo;
