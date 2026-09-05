export const getUserMediaStream = async ({
    audio = true,
    video = false,
} = {}) => {
    if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error(
            "MediaDevices API is not supported in this browser environment."
        );
    }

    return navigator.mediaDevices.getUserMedia({
        audio,
        video,
    });
};

export const getAudioCallStream = () =>
    getUserMediaStream({
        audio: true,
        video: false,
    });

export const getVideoCallStream = () =>
    getUserMediaStream({
        audio: true,
        video: {
            facingMode: "user",
        },
    });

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
