import { useState } from "react";
import { usePinMessageMutation, useUnpinMessageMutation } from "../../api/chatApi";

function PinMessageModal({ open, onClose, message, chatId, onSuccess }) {
    const [pinDuration, setPinDuration] = useState("24h");
    const [pinMessageMutation] = usePinMessageMutation();

    if (!open || !message) return null;

    const handleConfirmPin = async () => {
        try {
            const targetChatId = chatId || message?.chat_id;
            await pinMessageMutation({
                chatId: targetChatId,
                messageId: message.id,
                duration: pinDuration,
            }).unwrap();
            const durationLabel =
                pinDuration === "24h"
                    ? "24 hours"
                    : pinDuration === "7d"
                    ? "7 days"
                    : "30 days";
            onSuccess?.(`Pinned message for ${durationLabel}`);
            onClose();
        } catch (err) {
            console.error("Pin error:", err);
            onSuccess?.(err?.data?.error || "Could not pin message");
        }
    };

    return (
        <div className="whatsapp-pin-modal-backdrop" onClick={onClose}>
            <div className="whatsapp-pin-modal" onClick={(e) => e.stopPropagation()}>
                <div className="whatsapp-pin-modal-header">
                    <h3>Choose how long your pin lasts</h3>
                    <p className="whatsapp-pin-modal-sub">You can unpin at any time.</p>
                </div>

                <div className="whatsapp-pin-options">
                    <label className={`whatsapp-pin-radio-option ${pinDuration === "24h" ? "selected" : ""}`}>
                        <input
                            type="radio"
                            name="pinDuration"
                            value="24h"
                            checked={pinDuration === "24h"}
                            onChange={() => setPinDuration("24h")}
                        />
                        <span className="whatsapp-radio-custom" />
                        <span className="whatsapp-pin-label">24 hours</span>
                    </label>

                    <label className={`whatsapp-pin-radio-option ${pinDuration === "7d" ? "selected" : ""}`}>
                        <input
                            type="radio"
                            name="pinDuration"
                            value="7d"
                            checked={pinDuration === "7d"}
                            onChange={() => setPinDuration("7d")}
                        />
                        <span className="whatsapp-radio-custom" />
                        <span className="whatsapp-pin-label">7 days</span>
                    </label>

                    <label className={`whatsapp-pin-radio-option ${pinDuration === "30d" ? "selected" : ""}`}>
                        <input
                            type="radio"
                            name="pinDuration"
                            value="30d"
                            checked={pinDuration === "30d"}
                            onChange={() => setPinDuration("30d")}
                        />
                        <span className="whatsapp-radio-custom" />
                        <span className="whatsapp-pin-label">30 days</span>
                    </label>
                </div>

                <div className="whatsapp-pin-modal-footer">
                    <button
                        type="button"
                        className="whatsapp-pin-btn-cancel"
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="whatsapp-pin-btn-submit"
                        onClick={handleConfirmPin}
                    >
                        Pin
                    </button>
                </div>
            </div>
        </div>
    );
}

export default PinMessageModal;
