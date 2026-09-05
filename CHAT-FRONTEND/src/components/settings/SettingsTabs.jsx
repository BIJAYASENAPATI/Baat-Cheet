import React from "react";

const TABS = [
    { id: "profile", label: "Profile & Bio", icon: "👤" },
    { id: "security", label: "Security & Password", icon: "🔒" },
    { id: "privacy", label: "Privacy & Blocked Users", icon: "🛡️" },
    { id: "appearance", label: "Appearance & Preferences", icon: "🎨" },
];

const SettingsTabs = ({ activeTab, onSelectTab }) => {
    return (
        <nav className="settings-tabs" aria-label="Settings categories">
            {TABS.map((tab) => (
                <button
                    key={tab.id}
                    type="button"
                    className={`settings-tab-btn ${activeTab === tab.id ? "active" : ""}`}
                    onClick={() => onSelectTab(tab.id)}
                >
                    <span className="settings-tab-icon">{tab.icon}</span>
                    <span className="settings-tab-label">{tab.label}</span>
                </button>
            ))}
        </nav>
    );
};

export default SettingsTabs;
