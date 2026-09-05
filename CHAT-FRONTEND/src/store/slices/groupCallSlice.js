import { createSlice } from "@reduxjs/toolkit";
import { GROUP_CALL_PHASES } from "../../webrtc/groupCallConstants";

const initialState = {
    chatId: null,
    phase: GROUP_CALL_PHASES.IDLE,
    isVideoCall: false,
    participants: {},
    localUserId: null,
    joinedAt: null,
    startedAt: null,
    isMicEnabled: true,
    isCameraEnabled: true,
    isMinimized: false,
    error: null,
    discoveredCalls: [], // array of discovered active group calls
};

const groupCallSlice = createSlice({
    name: "groupCall",
    initialState,
    reducers: {
        beginJoinGroupCall: (state, action) => {
            state.chatId = action.payload.chatId;
            state.localUserId = action.payload.localUserId;
            state.isVideoCall = Boolean(action.payload.video ?? action.payload.isCameraEnabled);
            state.isCameraEnabled = state.isVideoCall;
            state.phase = GROUP_CALL_PHASES.JOINING;
            if (action.payload.startedAt) {
                state.startedAt = action.payload.startedAt;
            }
            state.joinedAt = action.payload.joinedAt || Date.now();
            state.error = null;
            state.incomingGroupCall = null;
        },

        setIncomingGroupCall: (state, action) => {
            state.incomingGroupCall = action.payload;
            if (action.payload?.started_at) {
                state.startedAt = new Date(action.payload.started_at).getTime();
            }
        },

        dismissIncomingGroupCall: (state) => {
            state.incomingGroupCall = null;
        },

        setActiveGroupCalls: (state, action) => {
            state.discoveredCalls = action.payload?.calls || [];
        },

        removeDiscoveredGroupCall: (state, action) => {
            const chatId = action.payload;
            state.discoveredCalls = state.discoveredCalls.filter(
                (c) => String(c.chat_id) !== String(chatId)
            );
        },

        setExistingParticipants: (state, action) => {
            const chatId = action.payload?.chatId || action.payload?.chat_id;
            const participants = action.payload?.participants;

            if (chatId && String(state.chatId) !== String(chatId)) {
                return;
            }

            if (action.payload?.callDetails?.started_at) {
                state.startedAt = new Date(action.payload.callDetails.started_at).getTime();
            } else if (!state.startedAt) {
                state.startedAt = Date.now();
            }

            for (const userId of participants || []) {
                if (userId === state.localUserId) {
                    continue;
                }

                state.participants[userId] = {
                    userId,
                    connectionState: "NEW",
                    isMicEnabled: true,
                    isCameraEnabled: true,
                };
            }

            state.phase = GROUP_CALL_PHASES.CONNECTING;
        },

        participantJoined: (state, action) => {
            const chatId = action.payload?.chatId || action.payload?.chat_id;
            const userId = action.payload?.userId;

            if (chatId && String(state.chatId) !== String(chatId)) {
                return;
            }

            if (!userId || userId === state.localUserId) {
                return;
            }

            state.participants[userId] = {
                userId,
                connectionState: "NEW",
                isMicEnabled: true,
                isCameraEnabled: true,
            };
        },

        participantLeft: (state, action) => {
            const chatId = action.payload?.chatId || action.payload?.chat_id;
            const userId = action.payload?.userId;

            if (chatId && String(state.chatId) !== String(chatId)) {
                return;
            }

            if (userId) {
                delete state.participants[userId];
            }
        },

        setParticipantConnectionState: (state, action) => {
            const { userId, connectionState } = action.payload;
            const participant = state.participants[userId];

            if (!participant) {
                return;
            }

            participant.connectionState = connectionState;
        },

        setGroupCallActive: (state, action) => {
            state.phase = GROUP_CALL_PHASES.ACTIVE;
            if (action?.payload?.started_at || action?.payload?.startedAt) {
                state.startedAt = new Date(action.payload.started_at || action.payload.startedAt).getTime();
            }
            if (!state.joinedAt) {
                state.joinedAt = Date.now();
            }
        },

        setGroupMicEnabled: (state, action) => {
            state.isMicEnabled = action.payload;
        },

        setGroupCameraEnabled: (state, action) => {
            state.isCameraEnabled = action.payload;
            if (action.payload) {
                state.isVideoCall = true;
            }
        },

        setMinimizedGroupCall: (state, action) => {
            state.isMinimized = action.payload;
        },

        setGroupCallPhase: (state, action) => {
            state.phase = action.payload;
        },

        setGroupCallError: (state, action) => {
            state.error = action.payload;
            state.phase = GROUP_CALL_PHASES.FAILED;
        },

        setGroupScreenSharing: (state, action) => {
            const { userId, isScreenSharing } = action.payload || {};
            state.screenSharerUserId = isScreenSharing ? userId : null;
        },

        resetGroupCall: () => initialState,
    },
});

export const {
    beginJoinGroupCall,
    setIncomingGroupCall,
    dismissIncomingGroupCall,
    setActiveGroupCalls,
    removeDiscoveredGroupCall,
    setExistingParticipants,
    participantJoined,
    participantLeft,
    setParticipantConnectionState,
    setGroupCallActive,
    setGroupMicEnabled,
    setGroupCameraEnabled,
    setMinimizedGroupCall,
    setGroupCallPhase,
    setGroupCallError,
    setGroupScreenSharing,
    resetGroupCall,
} = groupCallSlice.actions;

export default groupCallSlice.reducer;
