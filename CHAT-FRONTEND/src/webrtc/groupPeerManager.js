import { PeerConnectionManager } from "./peerConnection";
import {
    getGroupLocalStream,
    setGroupPeerManager,
    getGroupPeerManager,
    removeGroupPeer,
    setGroupRemoteStream,
} from "./groupCallSession";

export const createGroupPeer = ({
    userId,
    onIceCandidate,
    onConnectionStateChange,
}) => {
    if (!userId) {
        throw new Error("Group peer userId is required.");
    }

    const existing = getGroupPeerManager(userId);
    if (existing) {
        return existing;
    }

    const manager = new PeerConnectionManager({
        onIceCandidate: (candidate) => {
            onIceCandidate?.(userId, candidate);
        },
        onRemoteStream: (stream) => {
            setGroupRemoteStream(userId, stream);
        },
        onConnectionStateChange: (state) => {
            onConnectionStateChange?.(userId, state);
        },
    });

    manager.init();

    const localStream = getGroupLocalStream();
    if (localStream) {
        manager.addLocalStream(localStream);
    }

    setGroupPeerManager(userId, manager);

    return manager;
};

export const getOrCreateGroupPeer = (options) => {
    const existing = getGroupPeerManager(options.userId);
    if (existing) {
        if (options.onIceCandidate) {
            existing.onIceCandidate = (candidate) => options.onIceCandidate(options.userId, candidate);
        }
        if (options.onConnectionStateChange) {
            existing.onConnectionStateChange = (state) => options.onConnectionStateChange(options.userId, state);
        }
        const localStream = getGroupLocalStream();
        if (localStream && existing.pc && existing.pc.getSenders().length === 0) {
            existing.addLocalStream(localStream);
        }
        return existing;
    }
    return createGroupPeer(options);
};

export const destroyGroupPeer = (userId) => {
    removeGroupPeer(userId);
};

export { getGroupPeerManager };
