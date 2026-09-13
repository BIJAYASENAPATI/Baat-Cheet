import { ICE_SERVERS } from "./config";

export class PeerConnectionManager {
    constructor({ onIceCandidate, onRemoteStream, onConnectionStateChange } = {}) {
        this.pc = null;
        this.pendingCandidates = [];
        this.videoSender = null;
        this.audioSender = null;
        this.onIceCandidate = onIceCandidate || null;
        this.onRemoteStream = onRemoteStream || null;
        this.onConnectionStateChange = onConnectionStateChange || null;
    }

    init() {
        if (this.pc) {
            this.close();
        }

        this.pc = new RTCPeerConnection(ICE_SERVERS);
        this.pendingCandidates = [];
        this.videoSender = null;
        this.audioSender = null;

        this.pc.onicecandidate = (event) => {
            if (event.candidate && this.onIceCandidate) {
                this.onIceCandidate(event.candidate);
            }
        };

        this.pc.ontrack = (event) => {
            const stream =
                event.streams && event.streams[0]
                    ? event.streams[0]
                    : new MediaStream([event.track]);

            if (stream && this.onRemoteStream) {
                this.onRemoteStream(stream);
            }

            if (this.onConnectionStateChange) {
                this.onConnectionStateChange("connected");
            }
        };

        const handleStateChange = () => {
            if (!this.pc || !this.onConnectionStateChange) return;
            const state = this.pc.connectionState;
            const iceState = this.pc.iceConnectionState;

            if (state === "connected" || iceState === "connected" || iceState === "completed") {
                this.onConnectionStateChange("connected");
            } else if (state === "failed" || iceState === "failed") {
                this.onConnectionStateChange("failed");
            } else if (state === "disconnected" || iceState === "disconnected") {
                this.onConnectionStateChange("disconnected");
            } else if (state === "connecting" || iceState === "checking") {
                this.onConnectionStateChange("connecting");
            }
        };

        this.pc.onconnectionstatechange = handleStateChange;
        this.pc.oniceconnectionstatechange = handleStateChange;

        return this.pc;
    }

    addLocalStream(stream) {
        if (!this.pc || !stream) return;
        const currentSenders = this.pc.getSenders();
        stream.getTracks().forEach((track) => {
            const alreadyAdded = currentSenders.some(
                (s) => s.track === track || s.track?.id === track.id
            );
            if (!alreadyAdded) {
                const existingSender = currentSenders.find(
                    (s) => s.track?.kind === track.kind
                );
                if (existingSender) {
                    existingSender.replaceTrack(track).catch((e) => {
                        console.warn("[PeerConnection] replaceTrack notice:", e);
                    });
                    if (track.kind === "video") this.videoSender = existingSender;
                    if (track.kind === "audio") this.audioSender = existingSender;
                } else {
                    const sender = this.pc.addTrack(track, stream);
                    if (track.kind === "video") this.videoSender = sender;
                    if (track.kind === "audio") this.audioSender = sender;
                }
            }
        });
    }

    async replaceVideoTrack(newVideoTrack = null) {
        if (!this.pc) {
            throw new Error("Peer connection is not initialized.");
        }

        let sender = this.videoSender;

        if (!sender) {
            const senders = this.pc.getSenders();
            sender = senders.find((s) => s.track?.kind === "video");

            if (!sender) {
                sender = this.pc
                    .getTransceivers?.()
                    ?.find(
                        (t) =>
                            t.sender?.track?.kind === "video" ||
                            t.receiver?.track?.kind === "video"
                    )?.sender;
            }
        }

        if (!sender) {
            if (newVideoTrack) {
                this.videoSender = this.pc.addTrack(newVideoTrack);
                return;
            }
            throw new Error("No video sender is available.");
        }

        this.videoSender = sender;
        await sender.replaceTrack(newVideoTrack);
    }

    async createOffer(options = { offerToReceiveAudio: true, offerToReceiveVideo: true }) {
        if (!this.pc) throw new Error("PeerConnection not initialized");
        const offer = await this.pc.createOffer(options);
        await this.pc.setLocalDescription(offer);
        return offer;
    }

    async handleOffer(offer) {
        if (!this.pc) throw new Error("PeerConnection not initialized");
        if (this.pc.signalingState === "have-local-offer" || this.pc.signalingState === "have-remote-offer") {
            try {
                await this.pc.setLocalDescription({ type: "rollback" });
            } catch (rbErr) {
                console.warn("[PeerConnection] Rollback notice:", rbErr);
            }
        }
        await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
        await this.processPendingCandidates();

        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        return answer;
    }

    async handleAnswer(answer) {
        if (!this.pc) throw new Error("PeerConnection not initialized");
        // Only set remote answer if we have a pending local offer
        if (this.pc.signalingState !== "have-local-offer") {
            console.warn(`[PeerConnection] handleAnswer skipped: signalingState is "${this.pc.signalingState}", expected "have-local-offer"`);
            return;
        }
        try {
            await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
            await this.processPendingCandidates();
        } catch (err) {
            if (err?.name === "InvalidStateError" || this.pc?.signalingState === "stable") {
                console.warn("[PeerConnection] handleAnswer ignored InvalidStateError as connection is already stable:", err.message);
                return;
            }
            throw err;
        }
    }

    async addIceCandidate(candidate) {
        if (!candidate) return;
        if (this.pc && this.pc.remoteDescription && this.pc.remoteDescription.type) {
            try {
                await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                console.error("addIceCandidate error:", err);
            }
        } else {
            this.pendingCandidates.push(candidate);
        }
    }

    async processPendingCandidates() {
        if (!this.pc || !this.pc.remoteDescription) return;
        while (this.pendingCandidates.length > 0) {
            const candidate = this.pendingCandidates.shift();
            try {
                await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                console.error("processPendingCandidates error:", err);
            }
        }
    }

    close() {
        if (this.pc) {
            this.pc.onicecandidate = null;
            this.pc.ontrack = null;
            this.pc.onconnectionstatechange = null;
            this.pc.close();
            this.pc = null;
        }
        this.videoSender = null;
        this.audioSender = null;
        this.pendingCandidates = [];
    }
}
