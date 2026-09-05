import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { subscribeLocalStream } from "../../webrtc/callSession";
import { subscribeGroupStreams } from "../../webrtc/groupCallSession";
import { selectGroupCallInProgress } from "../../store/selectors/groupCallSelectors";

const LocalVideo = () => {
    const videoRef = useRef(null);
    const isGroupCallActive = useSelector(selectGroupCallInProgress);
    const directCallCameraEnabled = useSelector((state) => state.call.isCameraEnabled);
    const groupCallCameraEnabled = useSelector((state) => state.groupCall.isCameraEnabled);

    const isCameraEnabled = isGroupCallActive ? groupCallCameraEnabled : directCallCameraEnabled;

    useEffect(() => {
        const video = videoRef.current;
        let unsubscribe;

        if (isGroupCallActive) {
            unsubscribe = subscribeGroupStreams(({ localStream }) => {
                if (video) {
                    if (video.srcObject !== localStream) {
                        video.srcObject = localStream;
                    }
                    if (localStream) {
                        const playPromise = video.play();
                        if (playPromise !== undefined) {
                            playPromise.catch((err) => {
                                if (err.name !== "AbortError") {
                                    console.warn("Group local video playback notice:", err);
                                }
                            });
                        }
                    }
                }
            });
        } else {
            unsubscribe = subscribeLocalStream((stream) => {
                if (video) {
                    if (video.srcObject !== stream) {
                        video.srcObject = stream;
                    }
                    if (stream) {
                        const playPromise = video.play();
                        if (playPromise !== undefined) {
                            playPromise.catch((err) => {
                                if (err.name !== "AbortError") {
                                    console.warn("Local video playback notice:", err);
                                }
                            });
                        }
                    }
                }
            });
        }

        return () => {
            if (unsubscribe) unsubscribe();
            if (video) {
                video.srcObject = null;
            }
        };
    }, [isGroupCallActive]);

    return (
        <div className="local-video-container">
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`local-video-element ${
                    !isCameraEnabled ? "hidden-video" : ""
                }`}
            />

            {!isCameraEnabled && (
                <div className="video-off-placeholder">
                    <span>📷 Off</span>
                </div>
            )}
        </div>
    );
};

export default LocalVideo;
