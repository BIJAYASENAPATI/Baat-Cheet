import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useLogout } from "./useLogout";

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

export const useInactivityLogout = () => {
    const { accessToken } = useSelector((state) => state.auth);
    const { logout } = useLogout();

    const lastActivityRef = useRef(Date.now());
    const timerRef = useRef(null);

    useEffect(() => {
        if (!accessToken) return;

        const performLogout = () => {
            logout("You have been logged out due to 15 minutes of inactivity.");
        };

        const resetTimer = () => {
            lastActivityRef.current = Date.now();
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
            timerRef.current = setTimeout(performLogout, INACTIVITY_TIMEOUT_MS);
        };

        const handleUserActivity = () => {
            const now = Date.now();
            // Throttle timer reset to once per second for performance
            if (now - lastActivityRef.current > 1000) {
                resetTimer();
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                const idleTime = Date.now() - lastActivityRef.current;
                if (idleTime >= INACTIVITY_TIMEOUT_MS) {
                    performLogout();
                } else {
                    resetTimer();
                }
            }
        };

        const activityEvents = [
            "mousemove",
            "mousedown",
            "keydown",
            "touchstart",
            "scroll",
            "click",
            "pointerdown",
        ];

        activityEvents.forEach((evt) => {
            window.addEventListener(evt, handleUserActivity, { passive: true });
        });
        window.addEventListener("focus", handleVisibilityChange);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        resetTimer();

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
            activityEvents.forEach((evt) => {
                window.removeEventListener(evt, handleUserActivity);
            });
            window.removeEventListener("focus", handleVisibilityChange);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [accessToken, logout]);
};
