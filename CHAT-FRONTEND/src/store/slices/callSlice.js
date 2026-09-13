import { createSlice } from "@reduxjs/toolkit";
import { CALL_PHASES, CALL_TYPES } from "../../webrtc/callConstants";

const STORAGE_KEY = "active1to1CallSession";

const getSavedCallSession = () => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.call && (parsed.call.recipient || parsed.call.caller) && parsed.call.callType) {
                return {
                    call: parsed.call,
                    direction: parsed.direction || "OUTGOING",
                    phase: CALL_PHASES.ACTIVE,
                    isMicEnabled: parsed.isMicEnabled ?? true,
                    isSpeakerEnabled: parsed.isSpeakerEnabled ?? false,
                    isRemoteMicEnabled: parsed.isRemoteMicEnabled ?? true,
                    isCameraEnabled: parsed.isCameraEnabled ?? (parsed.call.callType === CALL_TYPES.VIDEO),
                    isRemoteCameraEnabled: parsed.isRemoteCameraEnabled ?? (parsed.call.callType === CALL_TYPES.VIDEO),
                    isScreenSharing: false,
                    isRemoteScreenSharing: false,
                    screenShareError: null,
                    connectedAt: parsed.connectedAt || Date.now(),
                    error: null,
                    isMinimized: Boolean(parsed.isMinimized),
                };
            }
        }
    } catch (_) {}
    return null;
};

const saveActiveCallSession = (state) => {
    try {
        if (
            state.call &&
            (state.phase === CALL_PHASES.ACTIVE ||
             state.phase === CALL_PHASES.CONNECTING)
        ) {
            sessionStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    call: state.call,
                    direction: state.direction,
                    connectedAt: state.connectedAt,
                    isCameraEnabled: state.isCameraEnabled,
                    isRemoteCameraEnabled: state.isRemoteCameraEnabled,
                    isMicEnabled: state.isMicEnabled,
                    isSpeakerEnabled: state.isSpeakerEnabled,
                    isMinimized: state.isMinimized,
                })
            );
        }
    } catch (_) {}
};

const clearSavedCallSession = () => {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
};

const defaultInitialState = {
    call: null,
    direction: null,
    phase: CALL_PHASES.IDLE,
    isMicEnabled: true,
    isSpeakerEnabled: false,
    isRemoteMicEnabled: true,
    isCameraEnabled: false,
    isRemoteCameraEnabled: false,
    isScreenSharing: false,
    isRemoteScreenSharing: false,
    screenShareError: null,
    connectedAt: null,
    error: null,
    isMinimized: false,
};

const initialState = getSavedCallSession() || defaultInitialState;

const callSlice = createSlice({
    name: "call",
    initialState,
    reducers: {
        startOutgoingCall: (state, action) => {
            state.call = action.payload;
            state.direction = "OUTGOING";
            state.phase = CALL_PHASES.CALLING;
            state.isMicEnabled = true;
            state.isSpeakerEnabled = false;
            state.isRemoteMicEnabled = true;
            state.connectedAt = null;
            state.isCameraEnabled =
                action.payload?.callType === CALL_TYPES.VIDEO;
            state.isRemoteCameraEnabled =
                action.payload?.callType === CALL_TYPES.VIDEO;
            state.error = null;
            state.isMinimized = false;
        },
        setIncomingCall: (state, action) => {
            state.call = action.payload;
            state.direction = "INCOMING";
            state.phase = CALL_PHASES.RINGING;
            state.isMicEnabled = true;
            state.isSpeakerEnabled = false;
            state.isRemoteMicEnabled = true;
            state.connectedAt = null;
            state.isCameraEnabled =
                action.payload?.callType === CALL_TYPES.VIDEO;
            state.isRemoteCameraEnabled =
                action.payload?.callType === CALL_TYPES.VIDEO;
            state.error = null;
            state.isMinimized = false;
        },
        setCallActive: (state, action) => {
            state.phase = CALL_PHASES.ACTIVE;
            if (action.payload?.connectedAt) {
                state.connectedAt = action.payload.connectedAt;
            } else if (!state.connectedAt) {
                state.connectedAt = Date.now();
            }
            saveActiveCallSession(state);
        },
        setCallData: (state, action) => {
            state.call = {
                ...state.call,
                ...action.payload,
            };
            if (action.payload?.connectedAt) {
                state.connectedAt = action.payload.connectedAt;
            }
            if (action.payload?.callType) {
                const isVideo = action.payload.callType === CALL_TYPES.VIDEO;
                state.isCameraEnabled = isVideo;
                state.isRemoteCameraEnabled = isVideo;
            }
            saveActiveCallSession(state);
        },
        setCallPhase: (state, action) => {
            state.phase = action.payload;
            if (action.payload === CALL_PHASES.ACTIVE && !state.connectedAt) {
                state.connectedAt = Date.now();
            }
            if (action.payload === CALL_PHASES.ACTIVE || action.payload === CALL_PHASES.CONNECTING) {
                saveActiveCallSession(state);
            } else if (action.payload === CALL_PHASES.ENDED || action.payload === CALL_PHASES.FAILED || action.payload === CALL_PHASES.IDLE) {
                clearSavedCallSession();
            }
        },
        setMicEnabled: (state, action) => {
            state.isMicEnabled = action.payload;
            saveActiveCallSession(state);
        },
        setSpeakerEnabled: (state, action) => {
            state.isSpeakerEnabled = action.payload;
            saveActiveCallSession(state);
        },
        setRemoteMicEnabled: (state, action) => {
            state.isRemoteMicEnabled = action.payload;
        },
        setCameraEnabled: (state, action) => {
            state.isCameraEnabled = action.payload;
            saveActiveCallSession(state);
        },
        setRemoteCameraEnabled: (state, action) => {
            state.isRemoteCameraEnabled = action.payload;
            saveActiveCallSession(state);
        },
        setScreenSharing: (state, action) => {
            state.isScreenSharing = Boolean(action.payload);
        },
        setRemoteScreenSharing: (state, action) => {
            state.isRemoteScreenSharing = Boolean(action.payload);
        },
        setScreenShareError: (state, action) => {
            state.screenShareError = action.payload || null;
        },
        setCallError: (state, action) => {
            state.error = action.payload;
        },
        setMinimizedCall: (state, action) => {
            state.isMinimized = Boolean(action.payload);
            saveActiveCallSession(state);
        },
        toggleMinimizeCall: (state) => {
            state.isMinimized = !state.isMinimized;
            saveActiveCallSession(state);
        },
        resetCall: () => {
            clearSavedCallSession();
            return defaultInitialState;
        },
    },
});

export const {
    startOutgoingCall,
    setIncomingCall,
    setCallActive,
    setCallData,
    setCallPhase,
    setMicEnabled,
    setSpeakerEnabled,
    setRemoteMicEnabled,
    setCameraEnabled,
    setRemoteCameraEnabled,
    setScreenSharing,
    setRemoteScreenSharing,
    setScreenShareError,
    setCallError,
    setMinimizedCall,
    toggleMinimizeCall,
    resetCall,
} = callSlice.actions;

export default callSlice.reducer;
