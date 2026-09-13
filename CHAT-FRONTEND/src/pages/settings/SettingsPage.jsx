import React, { useState } from "react";
import "./SettingsPage.css";
import SettingsTabs from "../../components/settings/SettingsTabs";
import ProfileSettings from "./ProfileSettings";
import SecuritySettings from "./SecuritySettings";
import PrivacySettings from "./PrivacySettings";
import AppearanceSettings from "./AppearanceSettings";

const SettingsPage = () => {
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
