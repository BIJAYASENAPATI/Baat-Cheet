export const createSilentMediaStream = ({ video = false } = {}) => {
    const tracks = [];
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            gain.gain.value = 0; // Silent
            osc.connect(gain);
            const dest = ctx.createMediaStreamDestination();
            gain.connect(dest);
            osc.start();
            const audioTrack = dest.stream.getAudioTracks()[0];
            if (audioTrack) {
                tracks.push(audioTrack);
            }
        }
    } catch (e) {
        console.warn("[Media 🎙️] Could not create synthetic audio track:", e);
    }

    if (video) {
        try {
            const canvas = document.createElement("canvas");
            canvas.width = 640;
            canvas.height = 480;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.fillStyle = "#1e293b";
                ctx.fillRect(0, 0, 640, 480);
            }
            const canvasStream = canvas.captureStream ? canvas.captureStream(10) : null;
            const videoTrack = canvasStream?.getVideoTracks()[0];
            if (videoTrack) {
                tracks.push(videoTrack);
            }
        } catch (e) {
            console.warn("[Media 🎥] Could not create synthetic video track:", e);
        }
    }

    return new MediaStream(tracks);
};

export const getUserMediaStream = async ({
    audio = true,
    video = false,
} = {}) => {
    // 1. Modern MediaDevices API
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        try {
            return await navigator.mediaDevices.getUserMedia({
                audio,
                video,
            });
        } catch (err) {
            console.warn("[Media 🎙️] navigator.mediaDevices.getUserMedia failed with constraints:", err?.name, err?.message);
            // If constraints were complex (like facingMode or audio processing), retry with basic booleans
            if (typeof audio === "object" || typeof video === "object") {
                try {
                    return await navigator.mediaDevices.getUserMedia({
                        audio: Boolean(audio),
                        video: Boolean(video),
                    });
                } catch (retryErr) {
                    console.warn("[Media 🎙️] Basic getUserMedia retry also failed:", retryErr?.name, retryErr?.message);
                    throw retryErr;
                }
            }
            throw err;
        }
    }

    // 2. Legacy getUserMedia fallback
    const legacyGUM =
        navigator?.getUserMedia ||
        navigator?.webkitGetUserMedia ||
        navigator?.mozGetUserMedia ||
        navigator?.msGetUserMedia;

    if (legacyGUM) {
        try {
            return await new Promise((resolve, reject) => {
                legacyGUM.call(navigator, { audio: Boolean(audio), video: Boolean(video) }, resolve, reject);
            });
        } catch (legacyErr) {
            console.warn("[Media 🎙️] legacy getUserMedia failed:", legacyErr);
            throw legacyErr;
        }
    }

    // 3. Notice for insecure HTTP context on mobile
    if (typeof window !== "undefined" && !window.isSecureContext && window.location.protocol !== "https:") {
        console.warn("[Media 🎙️] Mobile browser security policy: Camera and Microphone access requires HTTPS (e.g. deployed link or localhost with port-forwarding).");
    }

    console.warn("[Media 🎙️] MediaDevices API not available in this context. Using synthetic stream.");
    return createSilentMediaStream({ video: !!video });
};

export const getAudioCallStream = async () => {
    try {
        return await getUserMediaStream({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
            },
            video: false,
        });
    } catch {
        return await getUserMediaStream({
            audio: true,
            video: false,
        });
    }
};

export const getVideoCallStream = async () => {
    // 1. Try front camera
    try {
        return await getUserMediaStream({
            audio: true,
            video: {
                facingMode: "user",
            },
        });
    } catch (err1) {
        console.warn("[Media 🎥] Preferred video constraints failed, trying basic video...", err1);
    }

    // 2. Try simple video: true, audio: true
    try {
        return await getUserMediaStream({
            audio: true,
            video: true,
        });
    } catch (err2) {
        console.warn("[Media 🎥] Basic video failed, falling back to audio-only stream...", err2);
    }

    // 3. Fallback to audio-only
    return await getAudioCallStream();
};

export const stopMediaStream = (stream) => {
    if (!stream) return;
    try {
        stream.getTracks().forEach((track) => {
            track.stop();
        });
    } catch (error) {
        console.error("stopMediaStream error:", error);
    }
};

export const setAudioTrackEnabled = (stream, enabled) => {
    if (!stream) return false;
    const audioTracks = stream.getAudioTracks();
    audioTracks.forEach((track) => {
        track.enabled = !!enabled;
    });
    return audioTracks.length > 0;
};

export const setVideoTrackEnabled = (stream, enabled) => {
    if (!stream) return false;
    const videoTracks = stream.getVideoTracks();
    videoTracks.forEach((track) => {
        track.enabled = !!enabled;
    });
    return videoTracks.length > 0;
};

export const hasVideoTrack = (stream) => {
    if (!stream) return false;
    return stream.getVideoTracks().length > 0;
};

export const getVideoTrack = (stream) => {
    if (!stream) return null;
    return stream.getVideoTracks()[0] || null;
};

export const getMediaErrorMessage = (error) => {
    if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.protocol !== "https:" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
    ) {
        return "Camera and Mic access on mobile requires HTTPS (e.g. deployed link on Vercel or local HTTPS).";
    }

    switch (error?.name) {
        case "NotAllowedError":
            return "Camera or microphone permission was denied.";
        case "NotFoundError":
            return "Required camera or microphone was not found.";
        case "NotReadableError":
            return "Camera or microphone is currently unavailable.";
        case "OverconstrainedError":
            return "The requested camera configuration is unavailable.";
        default:
            return "Unable to access camera or microphone.";
    }
};
