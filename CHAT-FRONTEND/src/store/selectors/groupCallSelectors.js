import { createSelector } from "@reduxjs/toolkit";
import { GROUP_CALL_PHASES } from "../../webrtc/groupCallConstants";

export const selectGroupCall = (state) => state.groupCall;

const selectParticipantsMap = (state) => state.groupCall.participants;

export const selectGroupParticipants = createSelector(
    [selectParticipantsMap],
    (participants) => Object.values(participants || {})
);

export const selectGroupParticipantCount = createSelector(
    [(state) => state.groupCall.participants, (state) => state.groupCall.localUserId],
    (participants, localUserId) => {
        const remoteCount = Object.keys(participants || {}).length;
        return localUserId ? remoteCount + 1 : remoteCount;
    }
);

export const selectGroupCallInProgress = (state) =>
    Boolean(state.groupCall?.chatId) &&
    (state.groupCall.phase === GROUP_CALL_PHASES.JOINING ||
     state.groupCall.phase === GROUP_CALL_PHASES.CONNECTING ||
     state.groupCall.phase === GROUP_CALL_PHASES.ACTIVE);
