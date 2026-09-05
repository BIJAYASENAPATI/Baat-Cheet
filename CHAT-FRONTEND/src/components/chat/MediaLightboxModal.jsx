import { useEffect } from "react";
import ReactDOM from "react-dom";
import "./MediaLightboxModal.css";

function MediaLightboxModal({ url, type, message, onClose }) {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    if (!url) return null;

    const isVideo = type === "VIDEO" || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
    const isPdf = type === "DOCUMENT" || /\.pdf(\?.*)?$/i.test(url);
    const isImage = type === "IMAGE" || (type === "TEXT" && /\.(jpeg|jpg|gif|png|webp|svg)(\?.*)?$/i.test(url)) || (!isVideo && !isPdf);

    const filename = message?.filename || url.split("/").pop()?.split("?")[0] || "file";
    const senderName = message?.sender?.display_name || message?.sender_name || "Shared Media";
    const dateFormatted = message?.created_at
        ? new Date(message.created_at).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
          })
        : "";

    const modalContent = (
        <div className="wa-lightbox-overlay" onClick={onClose}>
            <div className="wa-lightbox-container" onClick={(e) => e.stopPropagation()}>
                {/* WhatsApp Header */}
                <div className="wa-lightbox-header">
                    <div className="wa-lightbox-sender">
                        <span className="wa-lightbox-title">{senderName}</span>
                        {dateFormatted && <span className="wa-lightbox-date">{dateFormatted}</span>}
                    </div>

                    <div className="wa-lightbox-actions">
                        <a
                            href={url}
                            download={filename}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wa-lightbox-btn"
                            title="Download"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                        </a>
                        <button type="button" className="wa-lightbox-btn close" onClick={onClose} title="Close (Esc)">
                            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Media Body */}
                <div className="wa-lightbox-body">
                    {isImage && (
                        <img
                            src={url}
                            alt={filename}
                            className="wa-lightbox-image"
                            crossOrigin="anonymous"
                            referrerPolicy="no-referrer"
                        />
                    )}

                    {isVideo && (
                        <video
                            src={url}
                            controls
                            autoPlay
                            className="wa-lightbox-video"
                        >
                            Your browser does not support video.
                        </video>
                    )}

                    {isPdf && (
                        <div className="wa-lightbox-pdf-container">
                            <iframe
                                src={`https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`}
                                title={filename}
                                className="wa-lightbox-pdf"
                            />
                            <div className="wa-pdf-actions-bar">
                                <span className="wa-pdf-filename">{filename}</span>
                                <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="wa-pdf-open-btn"
                                    title="Open raw PDF in new browser tab"
                                >
                                    Open Original PDF ↗
                                </a>
                            </div>
                        </div>
                    )}
                </div>
                {message?.caption && (
                    <div className="wa-lightbox-caption-footer">
                        <p className="wa-lightbox-caption-text">{message.caption}</p>
                    </div>
                )}
            </div>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
}

export default MediaLightboxModal;
