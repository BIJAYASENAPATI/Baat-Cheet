import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./SettingsPage.css";
import SettingsTabs from "../../components/settings/SettingsTabs";
import ProfileSettings from "./ProfileSettings";
import SecuritySettings from "./SecuritySettings";
import PrivacySettings from "./PrivacySettings";
import AppearanceSettings from "./AppearanceSettings";

const SettingsPage = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState("profile");

    const renderTabContent = () => {
        switch (activeTab) {
            case "profile":
                return <ProfileSettings />;
            case "security":
                return <SecuritySettings />;
            case "privacy":
                return <PrivacySettings />;
            case "appearance":
                return <AppearanceSettings />;
            default:
                return <ProfileSettings />;
        }
    };

    return (
        <div className="settings-page-wrapper">
            <header className="settings-header">
                <div className="settings-header-left">
                    <h1 className="settings-title">⚙️ Application Settings</h1>
                </div>
                <button
                    type="button"
                    className="settings-back-btn"
                    onClick={() => navigate("/")}
                    title="Back to Chat"
                    aria-label="Back to Chat"
                >
                    ← Back to Chats
                </button>
            </header>

            <div className="settings-container">
                <aside className="settings-sidebar">
                    <SettingsTabs activeTab={activeTab} onSelectTab={setActiveTab} />
                </aside>

                <main className="settings-main-content">
                    {renderTabContent()}
                </main>
            </div>
        </div>
    );
};

export default SettingsPage;
