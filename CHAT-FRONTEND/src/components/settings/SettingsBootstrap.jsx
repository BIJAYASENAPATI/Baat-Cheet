import { useEffect } from "react";
import { useSelector } from "react-redux";

const SettingsBootstrap = () => {
    const appearance = useSelector((state) => state.settings.appearance);

    useEffect(() => {
        const isDark = appearance === "dark";

        document.documentElement.setAttribute("data-theme", appearance);

        if (isDark) {
            document.body.classList.add("dark-mode");
            document.documentElement.classList.add("dark-mode");
        } else {
            document.body.classList.remove("dark-mode");
            document.documentElement.classList.remove("dark-mode");
        }
    }, [appearance]);

    return null;
};

export default SettingsBootstrap;
