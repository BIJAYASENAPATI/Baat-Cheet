import { stopMediaStream } from "./media";

let localStream = null;
const peerManagers = new Map();
const remoteStreams = new Map();
const streamListeners = new Set();

export const setGroupLocalStream = (stream) => {
    localStream = stream;
    notifyStreamListeners();
};

export const getGroupLocalStream = () => localStream;

export const setGroupPeerManager = (userId, manager) => {
    const existing = peerManagers.get(userId);

    if (existing && existing !== manager) {
        existing.close?.();
    }

    peerManagers.set(userId, manager);
};

export const getGroupPeerManager = (userId) => peerManagers.get(userId) || null;

export const getAllGroupPeerManagers = () => new Map(peerManagers);

export const removeGroupPeer = (userId) => {
    const manager = peerManagers.get(userId);
    manager?.close?.();
    peerManagers.delete(userId);

    const remoteStream = remoteStreams.get(userId);
    if (remoteStream) {
        stopMediaStream(remoteStream);
    }
    remoteStreams.delete(userId);

    notifyStreamListeners();
};

export const setGroupRemoteStream = (userId, stream) => {
    remoteStreams.set(userId, stream);
    notifyStreamListeners();
};

export const getGroupRemoteStream = (userId) => remoteStreams.get(userId) || null;

export const getAllGroupRemoteStreams = () => new Map(remoteStreams);

export const subscribeGroupStreams = (listener) => {
    streamListeners.add(listener);
    listener({
        localStream,
        remoteStreams: new Map(remoteStreams),
    });
    return () => {
        streamListeners.delete(listener);
    };
};

const notifyStreamListeners = () => {
    for (const listener of streamListeners) {
        listener({
            localStream,
            remoteStreams: new Map(remoteStreams),
        });
    }
};

let screenStream = null;

export const setGroupScreenStream = (stream) => {
    screenStream = stream;
};

export const getGroupScreenStream = () => screenStream;

export const clearGroupScreenStream = () => {
    if (screenStream) {
        stopMediaStream(screenStream);
        screenStream = null;
    }
};

export const clearGroupCallSession = () => {
    clearGroupScreenStream();

    for (const manager of peerManagers.values()) {
        manager?.close?.();
    }
    peerManagers.clear();

    for (const stream of remoteStreams.values()) {
        stopMediaStream(stream);
    }
    remoteStreams.clear();

    if (localStream) {
        stopMediaStream(localStream);
        localStream = null;
    }

    notifyStreamListeners();
};
