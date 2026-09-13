import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { subscribeRemoteStream } from "../../webrtc/callSession";

const RemoteAudio = () => {
    const audioRef = useRef(null);
    const { isSpeakerEnabled } = useSelector((state) => state.call);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const unsubscribe = subscribeRemoteStream((stream) => {
            if (audio && stream) {
                if (audio.srcObject !== stream) {
                    audio.srcObject = stream;
                }
                audio.muted = false;
                audio.volume = 1.0;

                // Ensure all incoming audio tracks are enabled
                stream.getAudioTracks().forEach((track) => {
                    track.enabled = true;
                });

                const playPromise = audio.play();
                if (playPromise !== undefined) {
                    playPromise.catch((error) => {
                        if (error.name === "AbortError") {
                            return;
                        }
                        console.warn("[RemoteAudio 🔊] Autoplay prevented, waiting for user gesture:", error);
                        const handleUserGesture = () => {
                            if (audio) {
                                audio.muted = false;
                                audio.volume = 1.0;
                                audio.play().catch(() => {});
                            }
                            window.removeEventListener("click", handleUserGesture);
                            window.removeEventListener("touchstart", handleUserGesture);
                            window.removeEventListener("keydown", handleUserGesture);
                        };
                        window.addEventListener("click", handleUserGesture, { once: true });
                        window.addEventListener("touchstart", handleUserGesture, { once: true });
                        window.addEventListener("keydown", handleUserGesture, { once: true });
                    });
                }
            }
        });

        return () => {
            unsubscribe();
            if (audio) {
                audio.srcObject = null;
            }
        };
    }, []);

    useEffect(() => {
        const audio = audioRef.current;
        if (audio) {
            audio.muted = false;
            audio.volume = 1.0;
        }
    }, [isSpeakerEnabled]);

    return (
        <audio
            ref={audioRef}
            autoPlay
            playsInline
            controls={false}
            style={{ position: "fixed", top: -9999, left: -9999, opacity: 0, pointerEvents: "none" }}
        />
    );
};

export default RemoteAudio;
