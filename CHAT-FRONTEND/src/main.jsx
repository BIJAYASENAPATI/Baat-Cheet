import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";
import AppProviders from "./app/providers";

import "./index.css";

// Auto-reload once when dynamic imports/chunks fail due to a new deployment update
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
