import { createSlice } from "@reduxjs/toolkit";
import { CALL_PHASES, CALL_TYPES } from "../../webrtc/callConstants";

const initialState = {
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
        },
        setCallPhase: (state, action) => {
            state.phase = action.payload;
            if (action.payload === CALL_PHASES.ACTIVE && !state.connectedAt) {
                state.connectedAt = Date.now();
            }
        },
        setMicEnabled: (state, action) => {
            state.isMicEnabled = action.payload;
        },
        setSpeakerEnabled: (state, action) => {
            state.isSpeakerEnabled = action.payload;
        },
        setRemoteMicEnabled: (state, action) => {
            state.isRemoteMicEnabled = action.payload;
        },
        setCameraEnabled: (state, action) => {
            state.isCameraEnabled = action.payload;
        },
        setRemoteCameraEnabled: (state, action) => {
            state.isRemoteCameraEnabled = action.payload;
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
        },
        toggleMinimizeCall: (state) => {
            state.isMinimized = !state.isMinimized;
        },
        resetCall: () => initialState,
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
