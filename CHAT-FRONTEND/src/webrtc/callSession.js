import { PeerConnectionManager } from "./peerConnection";
import { stopMediaStream } from "./media";
import { stopScreenShareStream } from "./screenShare";

let localStream = null;
let remoteStream = null;
let screenStream = null;
let peerManager = null;
let earlyIceCandidates = [];

const localStreamListeners = new Set();
const remoteStreamListeners = new Set();

export const addEarlyIceCandidate = (candidate) => {
    if (!candidate) return;
    if (peerManager) {
        peerManager.addIceCandidate(candidate);
    } else {
        earlyIceCandidates.push(candidate);
    }
};

export const setCallLocalStream = (stream) => {
    localStream = stream;
    if (peerManager && stream) {
        try {
            peerManager.addLocalStream(stream);
        } catch (err) {
            console.warn("[Call 📞] peerManager.addLocalStream notice:", err);
        }
    }
    localStreamListeners.forEach((listener) => {
        try {
            listener(localStream);
        } catch (err) {
            console.error("localStreamListener error:", err);
        }
    });
};

export const getCallLocalStream = () => localStream;

export const subscribeLocalStream = (listener) => {
    localStreamListeners.add(listener);
    if (localStream) {
        listener(localStream);
    }
    return () => {
        localStreamListeners.delete(listener);
    };
};

export const setCallRemoteStream = (stream) => {
    remoteStream = stream;
    remoteStreamListeners.forEach((listener) => {
        try {
            listener(remoteStream);
        } catch (err) {
            console.error("remoteStreamListener error:", err);
        }
    });
};

export const getCallRemoteStream = () => remoteStream;

export const subscribeRemoteStream = (listener) => {
    remoteStreamListeners.add(listener);
    if (remoteStream) {
        listener(remoteStream);
    }
    return () => {
        remoteStreamListeners.delete(listener);
    };
};

export const setCallScreenStream = (stream) => {
    screenStream = stream;
};

export const getCallScreenStream = () => screenStream;

export const disposeCallScreenStream = () => {
    if (screenStream) {
        const track = screenStream.getVideoTracks?.()[0];
        if (track) {
            track.onended = null;
        }
        stopScreenShareStream(screenStream);
        screenStream = null;
    }
};

export const clearCallScreenStream = () => {
    disposeCallScreenStream();
};

export const createCallPeerManager = (options) => {
    if (peerManager) {
        peerManager.close();
    }

    peerManager = new PeerConnectionManager(options);
    peerManager.init();

    if (localStream) {
        try {
            peerManager.addLocalStream(localStream);
        } catch (err) {
            console.warn("[Call 📞] Auto addLocalStream notice:", err);
        }
    }

    // Drain and apply any early ICE candidates received before peerManager was created
    if (earlyIceCandidates.length > 0) {
        const queued = [...earlyIceCandidates];
        earlyIceCandidates = [];
        queued.forEach((cand) => {
            peerManager.addIceCandidate(cand);
        });
    }

    return peerManager;
};

export const getCallPeerManager = () => peerManager;

export const clearCallSession = () => {
    disposeCallScreenStream();
    earlyIceCandidates = [];

    if (peerManager) {
        peerManager.close();
        peerManager = null;
    }

    if (localStream) {
        stopMediaStream(localStream);
        localStream = null;
    }

    if (remoteStream) {
        stopMediaStream(remoteStream);
        remoteStream = null;
    }

    localStreamListeners.forEach((listener) => listener(null));
    remoteStreamListeners.forEach((listener) => listener(null));
};
