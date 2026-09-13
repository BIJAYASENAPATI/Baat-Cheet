import React, { Component, StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app/App";
import AppProviders from "./app/providers";

import "./index.css";

class GlobalErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("Uncaught application error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{ padding: 24, background: "#f8fafc", minHeight: "100vh", fontFamily: "sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ maxWidth: 460, width: "100%", background: "#ffffff", padding: 24, borderRadius: 16, boxShadow: "0 10px 25px rgba(0,0,0,0.08)", textAlign: "center" }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
                        <h2 style={{ fontSize: 18, fontWeight: "700", color: "#0f172a", margin: "0 0 8px" }}>Something went wrong</h2>
                        <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 16px" }}>
                            The application encountered a transient loading issue.
                        </p>
                        <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, background: "#fee2e2", color: "#dc2626", padding: 10, borderRadius: 8, textAlign: "left", maxHeight: 120, overflow: "auto" }}>
                            {String(this.state.error?.message || this.state.error)}
                        </pre>
                        <button
                            type="button"
                            onClick={() => {
                                try {
                                    sessionStorage.clear();
                                    localStorage.removeItem("active1to1CallSession");
                                    localStorage.removeItem("activeGroupCallSession");
                                } catch (_) {}
                                window.location.reload();
                            }}
                            style={{ marginTop: 16, width: "100%", padding: "10px 16px", background: "#00a884", color: "#ffffff", border: "none", borderRadius: 8, fontWeight: "600", cursor: "pointer" }}
                        >
                            Reset & Reload App
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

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
        <GlobalErrorBoundary>
            <AppProviders>
                <App />
            </AppProviders>
        </GlobalErrorBoundary>
    </StrictMode>
);
