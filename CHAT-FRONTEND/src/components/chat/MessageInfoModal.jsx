import { getMessageLabel } from "../../utils/chatHelpers";

function MessageInfoModal({ open, onClose, message, currentUser }) {
    if (!open || !message) return null;

    const attachmentUrl = message?.media_url || message?.file_url;
    const isImage = attachmentUrl && (attachmentUrl.match(/\.(jpg|jpeg|png|gif|webp)/i) || attachmentUrl.includes("image/upload"));

    return (
        <div className="whatsapp-info-modal-backdrop" onClick={onClose}>
            <div className="whatsapp-info-modal" onClick={(e) => e.stopPropagation()}>
                <div className="whatsapp-info-modal-header">
                    <h3>Message info</h3>
                    <button
                        type="button"
                        className="whatsapp-info-close"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </div>
                <div className="whatsapp-info-modal-body">
                    <div className="whatsapp-info-preview">
                        {isImage ? (
                            <div className="whatsapp-info-media-thumb" style={{ textAlign: "center", marginBottom: 8 }}>
                                <img
                                    src={attachmentUrl}
                                    alt="Message attachment"
                                    style={{
                                        maxHeight: 160,
                                        maxWidth: "100%",
                                        borderRadius: 8,
                                        objectFit: "cover",
                                        boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                                    }}
                                />
                            </div>
                        ) : (
                            <p className="whatsapp-info-text">
                                {getMessageLabel(message, currentUser)}
                            </p>
                        )}
                    </div>
                    <div className="whatsapp-info-timestamps">
                        <div className="whatsapp-info-row">
                            <span className="info-icon read">✓✓</span>
                            <div>
                                <strong>Read / Delivered</strong>
                                <p>
                                    {message?.created_at
                                        ? new Date(message.created_at).toLocaleString([], {
                                              dateStyle: "medium",
                                              timeStyle: "short",
                                          })
                                        : "Just now"}
                                </p>
                            </div>
                        </div>
                        <div className="whatsapp-info-row">
                            <span className="info-icon sent">✓</span>
                            <div>
                                <strong>Sent</strong>
                                <p>
                                    {message?.created_at
                                        ? new Date(message.created_at).toLocaleString([], {
                                              dateStyle: "medium",
                                              timeStyle: "short",
                                          })
                                        : "Just now"}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default MessageInfoModal;
