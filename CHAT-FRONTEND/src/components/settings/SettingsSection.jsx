import React from "react";

const SettingsSection = ({ title, description, headerAction, children }) => {
    return (
        <section className="settings-section">
            <header className="settings-section-header">
                <div className="settings-section-header-left">
                    <h3 className="settings-section-title">{title}</h3>
                    {description && <p className="settings-section-desc">{description}</p>}
                </div>
                {headerAction && <div className="settings-section-header-right">{headerAction}</div>}
            </header>
            <div className="settings-section-content">{children}</div>
        </section>
    );
};

export default SettingsSection;
