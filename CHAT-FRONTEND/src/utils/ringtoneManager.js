class RingtoneManager {
    constructor() {
        this.audioCtx = null;
        this.intervalId = null;
        this.currentType = null;
        this.setupUserGestureUnlock();
    }

    initCtx() {
        try {
            if (!this.audioCtx) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass) {
                    this.audioCtx = new AudioContextClass();
                }
            }
            if (this.audioCtx && this.audioCtx.state === "suspended") {
                this.audioCtx.resume().catch(() => {});
            }
        } catch (e) {
            console.error("Ringtone AudioContext init error:", e);
        }
    }

    setupUserGestureUnlock() {
        const unlock = () => {
            if (this.audioCtx && this.audioCtx.state === "suspended") {
                this.audioCtx.resume().then(() => {
                    window.removeEventListener("click", unlock);
                    window.removeEventListener("keydown", unlock);
                    window.removeEventListener("touchstart", unlock);
                }).catch(() => {});
            }
        };

        if (typeof window !== "undefined") {
            window.addEventListener("click", unlock, { passive: true });
            window.addEventListener("keydown", unlock, { passive: true });
            window.addEventListener("touchstart", unlock, { passive: true });
        }
    }

    // WHATSAPP OUTGOING RINGBACK TONE (For Caller)
    // Realistic dual-frequency telephone ringback tone (440Hz + 480Hz)
    playOutgoingRing() {
        if (this.currentType === "OUTGOING") return;
        this.stop();
        this.currentType = "OUTGOING";
        this.initCtx();

        const playTone = () => {
            if (!this.audioCtx || this.currentType !== "OUTGOING") return;
            try {
                if (this.audioCtx.state === "suspended") {
                    this.audioCtx.resume().catch(() => {});
                }

                const now = this.audioCtx.currentTime;

                const osc1 = this.audioCtx.createOscillator();
                const osc2 = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                const filter = this.audioCtx.createBiquadFilter();

                osc1.type = "sine";
                osc2.type = "sine";
                osc1.frequency.setValueAtTime(440, now); // Standard ringback F1
                osc2.frequency.setValueAtTime(480, now); // Standard ringback F2

                filter.type = "lowpass";
                filter.frequency.setValueAtTime(1600, now);

                // Smooth gain envelope: 1.8 second ring duration
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
                gain.gain.setValueAtTime(0.22, now + 1.75);
                gain.gain.linearRampToValueAtTime(0, now + 1.85);

                osc1.connect(filter);
                osc2.connect(filter);
                filter.connect(gain);
                gain.connect(this.audioCtx.destination);

                osc1.start(now);
                osc2.start(now);
                osc1.stop(now + 1.9);
                osc2.stop(now + 1.9);
            } catch (err) {
                console.error("Error playing outgoing ringback tone:", err);
            }
        };

        playTone();
        this.intervalId = setInterval(() => {
            if (this.currentType === "OUTGOING") {
                playTone();
            }
        }, 3400);
    }

    // WHATSAPP INCOMING RINGTONE (For Receiver / Callee)
    // Rich polyphonic marimba chime sequence matching WhatsApp incoming melody
    playIncomingRing() {
        if (this.currentType === "INCOMING") return;
        this.stop();
        this.currentType = "INCOMING";
        this.initCtx();

        const playMelodyBurst = () => {
            if (!this.audioCtx || this.currentType !== "INCOMING") return;
            try {
                if (this.audioCtx.state === "suspended") {
                    this.audioCtx.resume().catch(() => {});
                }

                const now = this.audioCtx.currentTime;

                // WhatsApp signature incoming marimba notes (2 burst pulses)
                const pattern = [
                    // Burst 1
                    { freqs: [659.25, 987.77], delay: 0 },       // E5 + B5
                    { freqs: [830.61], delay: 0.12 },           // G#5
                    { freqs: [987.77, 1318.51], delay: 0.24 },   // B5 + E6
                    { freqs: [830.61], delay: 0.36 },           // G#5
                    // Burst 2
                    { freqs: [659.25, 987.77], delay: 0.62 },   // E5 + B5
                    { freqs: [830.61], delay: 0.74 },           // G#5
                    { freqs: [987.77, 1318.51], delay: 0.86 },   // B5 + E6
                    { freqs: [830.61], delay: 0.98 },           // G#5
                ];

                pattern.forEach(({ freqs, delay }) => {
                    const noteTime = now + delay;

                    freqs.forEach((freq) => {
                        const osc = this.audioCtx.createOscillator();
                        const gain = this.audioCtx.createGain();

                        osc.type = "sine";
                        osc.frequency.setValueAtTime(freq, noteTime);

                        // Warm marimba/bell decay
                        gain.gain.setValueAtTime(0, noteTime);
                        gain.gain.linearRampToValueAtTime(0.3, noteTime + 0.02);
                        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.38);

                        osc.connect(gain);
                        gain.connect(this.audioCtx.destination);

                        osc.start(noteTime);
                        osc.stop(noteTime + 0.4);
                    });
                });
            } catch (err) {
                console.error("Error playing incoming ringtone:", err);
            }
        };

        playMelodyBurst();
        this.intervalId = setInterval(() => {
            if (this.currentType === "INCOMING") {
                playMelodyBurst();
            }
        }, 2400);
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.currentType = null;
    }
}

export const ringtoneManager = new RingtoneManager();
