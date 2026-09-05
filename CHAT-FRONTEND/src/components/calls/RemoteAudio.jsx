import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { subscribeRemoteStream } from "../../webrtc/callSession";

const RemoteAudio = () => {
    const audioRef = useRef(null);
    const audioCtxRef = useRef(null);
    const gainNodeRef = useRef(null);
    const { isSpeakerEnabled } = useSelector((state) => state.call);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const unsubscribe = subscribeRemoteStream((stream) => {
            if (audio && stream) {
                audio.srcObject = stream;
                stream.getAudioTracks().forEach((t) => {
                    t.enabled = true;
                });

                audio.volume = isSpeakerEnabled ? 1.0 : 0.15;

                // Setup Web Audio API gain node for Loudspeaker amplification
                try {
                    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                    if (AudioContextClass && !audioCtxRef.current) {
                        const ctx = new AudioContextClass();
                        const source = ctx.createMediaStreamSource(stream);
                        const gain = ctx.createGain();
                        gain.gain.value = isSpeakerEnabled ? 3.5 : 0.3;
                        source.connect(gain);
                        gain.connect(ctx.destination);

                        audioCtxRef.current = ctx;
                        gainNodeRef.current = gain;
                    }
                } catch (err) {
                    console.warn("Web Audio API boost setup error:", err);
                }

                const playPromise = audio.play();
                if (playPromise !== undefined) {
                    playPromise.catch((error) => {
                        if (error.name === "AbortError") {
                            return;
                        }
                        if (error.name === "NotAllowedError") {
                            const handleUserGesture = () => {
                                audio.play().catch(() => {});
                                if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
                                    audioCtxRef.current.resume().catch(() => {});
                                }
                                window.removeEventListener("click", handleUserGesture);
                                window.removeEventListener("keydown", handleUserGesture);
                            };
                            window.addEventListener("click", handleUserGesture, { once: true });
                            window.addEventListener("keydown", handleUserGesture, { once: true });
                        }
                    });
                }
            }
        });

        return () => {
            unsubscribe();
            if (audioCtxRef.current) {
                audioCtxRef.current.close().catch(() => {});
                audioCtxRef.current = null;
                gainNodeRef.current = null;
            }
            if (audio) {
                audio.srcObject = null;
            }
        };
    }, []);

    useEffect(() => {
        const audio = audioRef.current;
        if (audio) {
            // Audio is never muted by speaker toggle (so call remains audible!)
            audio.muted = false;
            // Scale audio element volume: 1.0 (loudest) vs 0.15 (soft earpiece mode)
            audio.volume = isSpeakerEnabled ? 1.0 : 0.15;

            // Apply Web Audio gain boost when loudspeaker is ON
            if (gainNodeRef.current) {
                // 3.5x gain boost for Loudspeaker mode, 0.3x for Soft Earpiece mode
                gainNodeRef.current.gain.value = isSpeakerEnabled ? 3.5 : 0.3;
            }

            if (audioCtxRef.current && audioCtxRef.current.state === "suspended" && isSpeakerEnabled) {
                audioCtxRef.current.resume().catch(() => {});
            }
        }
    }, [isSpeakerEnabled]);

    return <audio ref={audioRef} autoPlay playsInline controls={false} style={{ display: "none" }} />;
};

export default RemoteAudio;
