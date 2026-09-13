import React, { useState } from "react";
import "./MuteModal.css";

function MuteModal({
    isOpen,
    title = "Mute notifications",
    onConfirm,
    onCancel,
    isLoading = false,
}) {
    const [selectedDuration, setSelectedDuration] = useState("8h");

    if (!isOpen) return null;

    const options = [
        { id: "8h", label: "8 hours" },
        { id: "1w", label: "1 week" },
        { id: "always", label: "Always" },
    ];

    const handleSubmit = (e) => {
        e?.preventDefault();
        onConfirm?.(selectedDuration);
    };

    return (
        <div className="mute-modal-overlay" onClick={onCancel}>
            <div
                className="mute-modal-container"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
            >
                <div className="mute-modal-header">
                    <h3>{title}</h3>
                    <p className="mute-modal-subtext">
                        Other participants will not see that you muted this chat. You will still receive notifications if you are mentioned.
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mute-modal-body">
                        <div className="mute-options-list">
                            {options.map((option) => (
                                <label
                                    key={option.id}
                                    className={`mute-option-item ${selectedDuration === option.id ? "selected" : ""}`}
                                    onClick={() => setSelectedDuration(option.id)}
                                >
                                    <input
                                        type="radio"
                                        name="muteDuration"
                                        value={option.id}
                                        checked={selectedDuration === option.id}
                                        onChange={() => setSelectedDuration(option.id)}
                                    />
                                    <span className="mute-radio-circle"></span>
                                    <span className="mute-option-label">{option.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="mute-modal-footer">
                        <button
                            type="button"
                            className="mute-btn mute-btn-cancel"
                            onClick={onCancel}
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="mute-btn mute-btn-confirm"
                            disabled={isLoading}
                        >
                            {isLoading ? "Muting..." : "OK"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default MuteModal;
