import { useState } from "react";
import { useSubmitReportMutation } from "../../api/reportApi";
import "./ReportMessageModal.css";

const REPORT_REASONS = [
    { value: "SPAM", label: "Spam or Scam" },
    { value: "HARASSMENT", label: "Harassment or Bullying" },
    { value: "ABUSE", label: "Abusive or Hateful Content" },
    { value: "INAPPROPRIATE_CONTENT", label: "Inappropriate or Explicit Media" },
    { value: "FRAUD", label: "Fraud or Impersonation" },
    { value: "THREAT", label: "Violence or Physical Threat" },
    { value: "OTHER", label: "Other Violation" },
];

function ReportMessageModal({ message, chatId, isOpen, onClose, onSuccess }) {
    const [reason, setReason] = useState("SPAM");
    const [description, setDescription] = useState("");
    const [blockUser, setBlockUser] = useState(false);
    const [statusAlert, setStatusAlert] = useState(null);

    const [submitReport, { isLoading }] = useSubmitReportMutation();

    if (!isOpen || !message) return null;

    const messageSnippet =
        message.content || message.text || (message.type !== "TEXT" ? `[${message.type} File]` : "Media item");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatusAlert(null);

        try {
            const res = await submitReport({
                reportedUserId: message.sender_id,
                chatId: Number(chatId),
                messageId: Number(message.id),
                reason,
                description,
                blockUser,
            }).unwrap();

            const successText = res?.message || "Message reported to moderators successfully.";
            setStatusAlert({ type: "success", text: successText });
            setTimeout(() => {
                onSuccess?.(successText);
                onClose();
            }, 1000);
        } catch (err) {
            const errText = err?.data?.error || err?.error || "Failed to submit report. Please try again.";
            setStatusAlert({ type: "error", text: errText });
        }
    };

    return (
        <div className="modal-backdrop report-message-backdrop" onClick={onClose}>
            <div className="modal-container report-message-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>🚩 Report Message</h3>
                    <button type="button" className="modal-close-btn" onClick={onClose}>
                        ✕
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="modal-body">
                    {/* Message Preview Snippet */}
                    <div className="report-message-preview">
                        <span className="preview-label">Selected Message:</span>
                        <div className="preview-content">"{messageSnippet}"</div>
                    </div>

                    {statusAlert && (
                        <div className={`report-alert ${statusAlert.type}`}>
                            {statusAlert.text}
                        </div>
                    )}

                    <div className="form-group">
                        <label>Reason for reporting:</label>
                        <select
                            className="form-select"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        >
                            {REPORT_REASONS.map((r) => (
                                <option key={r.value} value={r.value}>
                                    {r.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Additional Details (Optional):</label>
                        <textarea
                            className="form-textarea"
                            rows={3}
                            maxLength={1000}
                            placeholder="Provide details for the moderation team..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>

                    <div className="form-group checkbox-group">
                        <label className="checkbox-label" htmlFor="report-block-user-checkbox">
                            <input
                                id="report-block-user-checkbox"
                                name="blockUser"
                                type="checkbox"
                                checked={blockUser}
                                onChange={(e) => setBlockUser(e.target.checked)}
                            />
                            <span>Also block sender from messaging you</span>
                        </label>
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="admin-btn secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="admin-btn danger" disabled={isLoading}>
                            {isLoading ? "Submitting..." : "Submit Report"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ReportMessageModal;
