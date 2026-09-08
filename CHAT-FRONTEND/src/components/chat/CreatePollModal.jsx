import React, { useState } from "react";
import "./CreatePollModal.css";

export default function CreatePollModal({ isOpen, onClose, onSubmit }) {
    const [question, setQuestion] = useState("");
    const [options, setOptions] = useState(["", ""]);
    const [allowMultiple, setAllowMultiple] = useState(true);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    if (!isOpen) return null;

    const handleOptionChange = (index, value) => {
        const next = [...options];
        next[index] = value;

        // Auto-add an empty slot at the end if the last one was typed into, up to max 12 options
        if (index === next.length - 1 && value.trim() && next.length < 12) {
            next.push("");
        }

        setOptions(next);
        setError("");
    };

    const handleRemoveOption = (indexToRemove) => {
        if (options.length <= 2) return;
        const next = options.filter((_, idx) => idx !== indexToRemove);
        setOptions(next);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const trimmedQuestion = question.trim();
        if (!trimmedQuestion) {
            setError("Please ask a question");
            return;
        }

        const validOptions = options.map((opt) => opt.trim()).filter(Boolean);
        if (validOptions.length < 2) {
            setError("Please provide at least 2 options");
            return;
        }

        try {
            setSubmitting(true);
            await onSubmit({
                question: trimmedQuestion,
                options: validOptions,
                allow_multiple: allowMultiple,
            });
            handleClose();
        } catch (err) {
            console.error("Failed to create poll:", err);
            setError(err?.message || "Could not create poll");
        } finally {
            setSubmitting(false);
        }
    };

    const handleClose = () => {
        setQuestion("");
        setOptions(["", ""]);
        setAllowMultiple(true);
        setError("");
        setSubmitting(false);
        onClose();
    };

    const validOptionsCount = options.filter((o) => o.trim()).length;
    const canSubmit = question.trim().length > 0 && validOptionsCount >= 2 && !submitting;

    return (
        <div className="wa-poll-modal-backdrop" onClick={handleClose}>
            <div className="wa-poll-modal" onClick={(e) => e.stopPropagation()}>
                <header className="wa-poll-modal-header">
                    <div className="wa-poll-header-title-wrap">
                        <span className="wa-poll-header-icon">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" />
                            </svg>
                        </span>
                        <h3>Create Poll</h3>
                    </div>
                    <button
                        type="button"
                        className="wa-poll-close-btn"
                        onClick={handleClose}
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </header>

                <form onSubmit={handleSubmit} className="wa-poll-modal-body">
                    {error && (
                        <div className="wa-poll-error-banner" role="alert">
                            {error}
                        </div>
                    )}

                    {/* Question Field */}
                    <div className="wa-poll-field-group">
                        <label className="wa-poll-field-label">Question</label>
                        <input
                            type="text"
                            className="wa-poll-input wa-poll-question-input"
                            placeholder="Ask a question..."
                            value={question}
                            onChange={(e) => {
                                setQuestion(e.target.value);
                                setError("");
                            }}
                            maxLength={255}
                            autoFocus
                        />
                    </div>

                    {/* Options Fields */}
                    <div className="wa-poll-field-group">
                        <label className="wa-poll-field-label">
                            Options <span className="wa-poll-options-hint">({validOptionsCount}/12)</span>
                        </label>
                        <div className="wa-poll-options-list">
                            {options.map((opt, index) => (
                                <div key={index} className="wa-poll-option-row">
                                    <span className="wa-poll-option-handle">⠿</span>
                                    <input
                                        type="text"
                                        className="wa-poll-input wa-poll-option-input"
                                        placeholder={`+ Add option`}
                                        value={opt}
                                        onChange={(e) => handleOptionChange(index, e.target.value)}
                                        maxLength={100}
                                    />
                                    {options.length > 2 && (
                                        <button
                                            type="button"
                                            className="wa-poll-option-remove-btn"
                                            onClick={() => handleRemoveOption(index)}
                                            title="Remove option"
                                            aria-label="Remove option"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Allow Multiple Answers Toggle */}
                    <div className="wa-poll-toggle-row">
                        <div className="wa-poll-toggle-text">
                            <strong>Allow multiple answers</strong>
                            <p>Participants can select more than one option</p>
                        </div>
                        <label className="wa-poll-switch">
                            <input
                                type="checkbox"
                                checked={allowMultiple}
                                onChange={(e) => setAllowMultiple(e.target.checked)}
                            />
                            <span className="wa-poll-slider" />
                        </label>
                    </div>

                    {/* Actions */}
                    <div className="wa-poll-modal-actions">
                        <button
                            type="button"
                            className="wa-poll-btn secondary"
                            onClick={handleClose}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="wa-poll-btn primary"
                            disabled={!canSubmit}
                        >
                            {submitting ? "Sending..." : "Create Poll"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
