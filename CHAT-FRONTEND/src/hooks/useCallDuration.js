import { useEffect, useState } from "react";

export const useCallDuration = (connectedAt) => {
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        if (!connectedAt) {
            setElapsedSeconds(0);
            return;
        }

        const update = () => {
            const seconds = Math.max(
                0,
                Math.floor((Date.now() - connectedAt) / 1000)
            );
            setElapsedSeconds(seconds);
        };

        update();

        const interval = window.setInterval(update, 1000);

        return () => {
            window.clearInterval(interval);
        };
    }, [connectedAt]);

    return elapsedSeconds;
};

export const formatCallDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
        remainingSeconds
    ).padStart(2, "0")}`;
};
