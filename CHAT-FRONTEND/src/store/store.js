import { configureStore } from "@reduxjs/toolkit";
import { baseApi } from "../api/baseApi";
import authReducer from "./slices/authSlice";
import moderationReducer from "./slices/moderationSlice";
import callReducer from "./slices/callSlice";
import groupCallReducer from "./slices/groupCallSlice";
import whiteboardReducer from "./slices/whiteboardSlice";
import settingsReducer from "./slices/settingsSlice";

export const store = configureStore({
    reducer: {
        auth: authReducer,
        moderation: moderationReducer,
        call: callReducer,
        groupCall: groupCallReducer,
        whiteboard: whiteboardReducer,
        settings: settingsReducer,
        [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(baseApi.middleware),
});
