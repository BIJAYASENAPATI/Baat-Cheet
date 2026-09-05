import { createSlice } from "@reduxjs/toolkit";

const STORAGE_KEY = "chat-settings";

const loadStoredSettings = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return {};
        }
        return JSON.parse(raw);
    } catch {
        return {};
    }
};

const stored = loadStoredSettings();

const initialState = {
    appearance: stored.appearance === "dark" ? "dark" : "light",
    notificationSounds: stored.notificationSounds ?? true,
    desktopNotifications: stored.desktopNotifications ?? true,
};

const persistSettings = (state) => {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                appearance: state.appearance,
                notificationSounds: state.notificationSounds,
                desktopNotifications: state.desktopNotifications,
            })
        );
    } catch {
        // localStorage unavailable.
    }
};

const settingsSlice = createSlice({
    name: "settings",
    initialState,
    reducers: {
        setAppearance: (state, action) => {
            const value = action.payload;
            if (value !== "light" && value !== "dark") {
                return;
            }
            state.appearance = value;
            persistSettings(state);
        },

        setNotificationSounds: (state, action) => {
            state.notificationSounds = Boolean(action.payload);
            persistSettings(state);
        },

        setDesktopNotifications: (state, action) => {
            state.desktopNotifications = Boolean(action.payload);
            persistSettings(state);
        },

        resetLocalSettings: (state) => {
            state.appearance = "light";
            state.notificationSounds = true;
            state.desktopNotifications = true;
            persistSettings(state);
        },
    },
});

export const {
    setAppearance,
    setNotificationSounds,
    setDesktopNotifications,
    resetLocalSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;
