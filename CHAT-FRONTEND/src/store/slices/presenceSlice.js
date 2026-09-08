import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    // Dictionary: { [phoneNumber]: { is_online: boolean, last_seen: string | null } }
    byPhone: {},
};

export const presenceSlice = createSlice({
    name: "presence",
    initialState,
    reducers: {
        setUserPresence: (state, action) => {
            const { userId, is_online, last_seen } = action.payload || {};
            if (!userId) return;

            const existing = state.byPhone[userId] || {};
            const nextOnline = Boolean(is_online);
            let nextLastSeen = existing.last_seen ?? null;

            if (last_seen !== undefined) {
                nextLastSeen = last_seen;
            }

            state.byPhone[userId] = {
                is_online: nextOnline,
                last_seen: nextLastSeen,
            };
        },
        setBulkPresence: (state, action) => {
            const updates = action.payload;
            if (Array.isArray(updates)) {
                updates.forEach((item) => {
                    const { userId, is_online, last_seen } = item || {};
                    if (!userId) return;
                    const existing = state.byPhone[userId] || {};
                    state.byPhone[userId] = {
                        is_online: Boolean(is_online),
                        last_seen: last_seen !== undefined ? last_seen : (existing.last_seen ?? null),
                    };
                });
            }
        },
        clearPresence: (state) => {
            state.byPhone = {};
        },
    },
});

export const { setUserPresence, setBulkPresence, clearPresence } = presenceSlice.actions;
export default presenceSlice.reducer;
