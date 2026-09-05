export const SCREEN_SHARE_ERROR_CODES = {
    UNSUPPORTED: "SCREEN_SHARE_UNSUPPORTED",
    PERMISSION_DENIED: "SCREEN_SHARE_PERMISSION_DENIED",
    CANCELLED: "SCREEN_SHARE_CANCELLED",
    SOURCE_NOT_FOUND: "SCREEN_SHARE_SOURCE_NOT_FOUND",
    SOURCE_UNAVAILABLE: "SCREEN_SHARE_SOURCE_UNAVAILABLE",
    CONSTRAINT_FAILED: "SCREEN_SHARE_CONSTRAINT_FAILED",
    NO_VIDEO_TRACK: "SCREEN_SHARE_NO_VIDEO_TRACK",
    TRACK_REPLACEMENT_FAILED: "SCREEN_SHARE_TRACK_REPLACEMENT_FAILED",
    SESSION_INVALID: "SCREEN_SHARE_SESSION_INVALID",
    UNKNOWN: "SCREEN_SHARE_UNKNOWN_ERROR",
};

export const isScreenShareSupported = () => {
    return Boolean(navigator?.mediaDevices?.getDisplayMedia);
};

export const normalizeScreenShareError = (error) => {
    if (error?.code && Object.values(SCREEN_SHARE_ERROR_CODES).includes(error.code)) {
        return {
            code: error.code,
            message: error.message || "Screen sharing failed.",
        };
    }

    switch (error?.name) {
        case "NotAllowedError":
            return {
                code: SCREEN_SHARE_ERROR_CODES.PERMISSION_DENIED,
                message: "Screen sharing was cancelled or permission was denied.",
            };

        case "AbortError":
            return {
                code: SCREEN_SHARE_ERROR_CODES.CANCELLED,
                message: "Screen sharing was cancelled.",
            };

        case "NotFoundError":
            return {
                code: SCREEN_SHARE_ERROR_CODES.SOURCE_NOT_FOUND,
                message: "No screen-sharing source is available.",
            };

        case "NotReadableError":
            return {
                code: SCREEN_SHARE_ERROR_CODES.SOURCE_UNAVAILABLE,
                message: "The selected screen cannot currently be captured.",
            };

        case "OverconstrainedError":
            return {
                code: SCREEN_SHARE_ERROR_CODES.CONSTRAINT_FAILED,
                message: "The selected screen does not support the requested capture settings.",
            };

        default:
            return {
                code: SCREEN_SHARE_ERROR_CODES.UNKNOWN,
                message: error?.message || "Unable to start screen sharing.",
            };
    }
};

export const getScreenShareStream = async ({ includeAudio = true } = {}) => {
    if (!isScreenShareSupported()) {
        const err = new Error("Screen sharing is not supported by this browser.");
        err.code = SCREEN_SHARE_ERROR_CODES.UNSUPPORTED;
        throw err;
    }

    const audioConstraints = includeAudio
        ? {
              echoCancellation: true,
              noiseSuppression: true,
              suppressLocalAudioPlayback: false,
          }
        : false;

    const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
            cursor: "always",
        },
        audio: audioConstraints,
        systemAudio: "include",
    });

    const screenTrack = getScreenVideoTrack(stream);
    if (!screenTrack) {
        stopScreenShareStream(stream);
        const err = new Error("Screen capture did not provide a video track.");
        err.code = SCREEN_SHARE_ERROR_CODES.NO_VIDEO_TRACK;
        throw err;
    }

    return stream;
};

export const getScreenVideoTrack = (stream) => {
    return stream?.getVideoTracks?.()[0] ?? null;
};

export const getScreenAudioTrack = (stream) => {
    return stream?.getAudioTracks?.()[0] ?? null;
};

export const hasScreenVideoTrack = (stream) => {
    return Boolean(getScreenVideoTrack(stream));
};

export const stopScreenShareStream = (stream) => {
    if (!stream) {
        return;
    }

    stream.getTracks().forEach((track) => {
        track.stop();
    });
};

export const getScreenShareErrorMessage = (error) => {
    return normalizeScreenShareError(error).message;
};
