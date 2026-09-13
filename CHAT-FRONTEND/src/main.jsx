import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";
import AppProviders from "./app/providers";

import "./index.css";

// Suppress noisy browser extension errors and handle chunk preload errors
window.addEventListener("unhandledrejection", (event) => {
    const msg = String(event?.reason?.message || event?.reason || "");
    if (
        msg.includes("message channel closed") ||
        msg.includes("listener indicated an asynchronous response") ||
        msg.includes("ResizeObserver loop")
    ) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }
});

window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    window.location.reload();
});

createRoot(
    document.getElementById("root")
).render(
    <StrictMode>
        <AppProviders>
            <App />
        </AppProviders>
    </StrictMode>
);
