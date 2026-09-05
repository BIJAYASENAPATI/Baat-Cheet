import React from "react";
import { useDispatch, useSelector } from "react-redux";
import {
    setAppearance,
    setNotificationSounds,
    setDesktopNotifications,
    resetLocalSettings,
} from "../../store/slices/settingsSlice";
import SettingsSection from "../../components/settings/SettingsSection";

const AppearanceSettings = () => {
    const dispatch = useDispatch();
    const { appearance, notificationSounds, desktopNotifications } = useSelector(
        (state) => state.settings
    );

    const handleDesktopToggle = async (e) => {
        const checked = e.target.checked;
        if (checked && "Notification" in window && Notification.permission === "default") {
            try {
                const permission = await Notification.requestPermission();
                if (permission !== "granted") {
                    dispatch(setDesktopNotifications(false));
                    return;
                }
            } catch (err) {
                console.error("Desktop notification permission error:", err);
            }
        }
        dispatch(setDesktopNotifications(checked));
    };

    return (
        <SettingsSection
            title="Appearance & Local Preferences"
            description="Customize theme styling, notification audio, and browser popup alerts. Stored locally on this device."
        >
            <div className="appearance-options">
                <h4>Theme Selection</h4>
                <div className="theme-toggle-group">
                    <label htmlFor="theme-dark-radio" className={`theme-card ${appearance === "dark" ? "selected" : ""}`}>
                        <input
                            id="theme-dark-radio"
                            type="radio"
                            name="appearance"
                            value="dark"
                            checked={appearance === "dark"}
                            onChange={() => dispatch(setAppearance("dark"))}
                        />
                        <div className="theme-card-content">
                            <span className="theme-icon">🌙</span>
                            <span className="theme-name">Dark Mode</span>
                            <span className="theme-desc">Sleek dark theme optimized for low light</span>
                        </div>
                    </label>

                    <label htmlFor="theme-light-radio" className={`theme-card ${appearance === "light" ? "selected" : ""}`}>
                        <input
                            id="theme-light-radio"
                            type="radio"
                            name="appearance"
                            value="light"
                            checked={appearance === "light"}
                            onChange={() => dispatch(setAppearance("light"))}
                        />
                        <div className="theme-card-content">
                            <span className="theme-icon">☀️</span>
                            <span className="theme-name">Light Mode</span>
                            <span className="theme-desc">Clean bright theme with high contrast</span>
                        </div>
                    </label>
                </div>
            </div>

            <div className="local-toggle-options">
                <h4>Notification Preferences</h4>

                <label htmlFor="notification-sounds-checkbox" className="toggle-row">
                    <div className="toggle-label-group">
                        <span className="toggle-title">🔊 Notification Sounds</span>
                        <span className="toggle-desc">Play audio chimes for new messages and incoming call alerts</span>
                    </div>
                    <input
                        id="notification-sounds-checkbox"
                        name="notificationSounds"
                        type="checkbox"
                        checked={notificationSounds}
                        onChange={(e) => dispatch(setNotificationSounds(e.target.checked))}
                        className="toggle-checkbox"
                    />
                </label>

                <label htmlFor="desktop-notifications-checkbox" className="toggle-row">
                    <div className="toggle-label-group">
                        <span className="toggle-title">🖥️ Desktop Notifications</span>
                        <span className="toggle-desc">Show native browser popups when messages arrive in background</span>
                    </div>
                    <input
                        id="desktop-notifications-checkbox"
                        name="desktopNotifications"
                        type="checkbox"
                        checked={desktopNotifications}
                        onChange={handleDesktopToggle}
                        className="toggle-checkbox"
                    />
                </label>
            </div>

            <div className="reset-settings-box">
                <button
                    type="button"
                    onClick={() => dispatch(resetLocalSettings())}
                    className="reset-settings-btn"
                >
                    ↺ Reset Local Preferences
                </button>
            </div>
        </SettingsSection>
    );
};

export default AppearanceSettings;
