import { useState, useEffect } from "react";
import "./ReportModal.css";
import { useSubmitReportMutation } from "../../api/reportApi";
import {
    REPORT_REASONS,
    REPORT_REASON_OPTIONS,
    REPORT_DESCRIPTION_MAX_LENGTH,
} from "../../utils/reportConstants";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import { getMessageLabel } from "../../utils/chatHelpers";

function ReportModal({ isOpen, onClose, target }) {
    const [reason, setReason] = useState(REPORT_REASONS.HARASSMENT);
    const [description, setDescription] = useState("");
    const [blockUser, setBlockUser] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    const [submitReport, { isLoading }] = useSubmitReportMutation();

    useEffect(() => {
        if (isOpen) {
            setReason(REPORT_REASONS.HARASSMENT);
            setDescription("");
            setBlockUser(false);
            setErrorMsg("");
            setSuccessMsg("");
        }
    }, [isOpen, target]);

    if (!isOpen || !target || !target.user || !target.chat) {
        return null;
    }

    const isMessageReport = Boolean(target.message);
    const reportedUserName =
        target.user.display_name || target.user.phone_number || "User";

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        try {
            const res = await submitReport({
                reportedUserId: target.user.phone_number,
                chatId: target.chat.id,
                messageId: target.message?.id || null,
                reason,
                description,
                blockUser,
            }).unwrap();

            setSuccessMsg(
                res.message ||
                    (blockUser
                        ? "User reported and blocked successfully."
                        : "Report submitted successfully.")
            );

            setTimeout(() => {
                onClose();
            }, 1500);
        } catch (err) {
            setErrorMsg(getApiErrorMessage(err, "Failed to submit report"));
        }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="modal-container report-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <h3>
                        {isMessageReport ? "Report Message" : "Report User"}
                    </h3>
                    <button
                        type="button"
                        className="modal-close-btn"
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        ✕
                    </button>
                </div>

                <div className="modal-body">
                    <p className="report-target-info">
                        Reporting <strong>{reportedUserName}</strong>
                        {isMessageReport && (
                            <span className="reported-message-preview">
                                {" for message: "}
                                <em>
                                    "
                                    {(() => {
                                        const label = getMessageLabel(target.message);
                                        return label.length > 60
                                            ? `${label.slice(0, 60)}...`
                                            : label || "[Media]";
                                    })()}
                                    "
                                </em>
                            </span>
                        )}
                    </p>

                    {errorMsg && (
                        <div className="report-error-banner">
                            <p>{errorMsg}</p>
                        </div>
                    )}

                    {successMsg && (
                        <div className="report-success-banner">
                            <p>{successMsg}</p>
                        </div>
                    )}

                    {!successMsg && (
                        <form onSubmit={handleSubmit} className="report-form">
                            <div className="form-group">
                                <label htmlFor="report-reason-select">
                                    Reason for report
                                </label>
                                <select
                                    id="report-reason-select"
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    disabled={isLoading}
                                    className="form-control"
                                >
                                    {REPORT_REASON_OPTIONS.map((opt) => (
                                        <option
                                            key={opt.value}
                                            value={opt.value}
                                        >
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <div className="label-with-counter">
                                    <label htmlFor="report-description-input">
                                        Description (optional)
                                    </label>
                                    <span className="char-counter">
                                        {description.length} /{" "}
                                        {REPORT_DESCRIPTION_MAX_LENGTH}
                                    </span>
                                </div>
                                <textarea
                                    id="report-description-input"
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    maxLength={REPORT_DESCRIPTION_MAX_LENGTH}
                                    rows={4}
                                    placeholder="Provide additional details to help our moderation team review this report..."
                                    disabled={isLoading}
                                    className="form-control"
                                />
                            </div>

                            <div className="form-group checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={blockUser}
                                        onChange={(e) =>
                                            setBlockUser(e.target.checked)
                                        }
                                        disabled={isLoading}
                                    />
                                    <span>
                                        Also block <strong>{reportedUserName}</strong>
                                    </span>
                                </label>
                                <p className="help-text">
                                    Blocking will prevent this user from sending you messages or calling you.
                                </p>
                            </div>

                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={onClose}
                                    disabled={isLoading}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-danger"
                                    disabled={isLoading}
                                >
                                    {isLoading ? "Submitting..." : "Submit Report"}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ReportModal;
