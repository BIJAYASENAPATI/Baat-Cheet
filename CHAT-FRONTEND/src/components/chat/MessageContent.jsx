import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useStartAudioCall } from "../../hooks/useStartAudioCall";
import { useStartVideoCall } from "../../hooks/useStartVideoCall";
import { useGroupCall } from "../../hooks/useGroupCall";
import { setMinimizedCall } from "../../store/slices/callSlice";
import MediaLightboxModal from "./MediaLightboxModal";
import LocationMessageCard from "./LocationMessageCard";
import PollMessageCard from "./PollMessageCard";

function MessageContent({
    message,
    chat,
    recipient,
    liveLocationUpdates,
    onStopLiveLocation,
    isSelectionMode = false,
    onToggleSelect,
}) {
    const dispatch = useDispatch();
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const { user } = useSelector((state) => state.auth || {});
    const activeCallState = useSelector((state) => state.call || {});
    const discoveredCalls = useSelector((state) => state.groupCall?.discoveredCalls || []);
    const { startAudioCall } = useStartAudioCall();
    const { startVideoCall } = useStartVideoCall();
    const { startOrJoinGroupCall } = useGroupCall();

    if (!message) {
        return null;
    }

    const type = message.type || "TEXT";
    const url = (message.content || "").trim();

    // ── POLL MESSAGE ──────────────────────────────────────────
    const isPollContent =
        type === "POLL" ||
        url.startsWith('{"type":"poll"') ||
        (url.startsWith('{"question"') && url.includes('"options"'));

    if (isPollContent) {
        return <PollMessageCard message={message} />;
    }

    // ── LOCATION / LIVE LOCATION ──────────────────────────────
    const isLocationContent =
        type === "LOCATION" ||
        message.location_latitude != null ||
        url.startsWith('{"type":"location"') ||
        url.startsWith('{"type":"live_location"');

    if (isLocationContent) {
        const liveUpdate = liveLocationUpdates?.[message.id] || null;
        const currentUserPhone = user?.phone_number;
        const isOwn = message.sender_id === currentUserPhone || message.sender?.phone_number === currentUserPhone;
        return (
            <LocationMessageCard
                message={message}
                isOwn={isOwn}
                liveUpdate={liveUpdate}
                onStopLiveLocation={onStopLiveLocation}
            />
        );
    }

    let callData = null;
    if (type === "CALL") {
        try {
            callData = typeof message.content === "string" ? JSON.parse(message.content) : message.content;
        } catch {
            callData = { callType: "AUDIO", status: "MISSED", duration: 0 };
        }
    } else if (type === "TEXT" && typeof message.content === "string" && message.content.startsWith('{"callType"')) {
        try {
            callData = JSON.parse(message.content);
        } catch {
            callData = null;
        }
    }

    if (callData) {
        const currentPhone = user?.phone_number;
        const isOutgoing = message.sender_id === currentPhone;
        const isVideo = callData.callType === "VIDEO";
        const isGroup = chat?.chat_type === "GROUP" || Boolean(callData.isGroup);
        const isEnded = callData.status === "ENDED";
        const isMissedOrRejected = callData.status === "MISSED" || callData.status === "REJECTED";
        const isOngoing = !isEnded && !isMissedOrRejected && (callData.status === "ACCEPTED" || callData.status === "ONGOING");
        const isMissedIncoming = !isOutgoing && isMissedOrRejected;

        let statusText = "Ended";
        if (isOngoing) {
            statusText = isGroup ? "Group call active • Tap to join" : "Ongoing call • Tap to return";
        } else if (isMissedOrRejected) {
            statusText = isVideo ? "Missed video call" : "Missed voice call";
        } else {
            const duration = Number(callData.duration) || 0;
            const mins = Math.floor(duration / 60);
            const secs = duration % 60;
            statusText = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        }

        const handleCallCardClick = (e) => {
            if (isSelectionMode) {
                e.stopPropagation();
                onToggleSelect?.();
                return;
            }

            e.stopPropagation();

            if (activeCallState?.phase && activeCallState.phase !== "IDLE") {
                dispatch(setMinimizedCall(false));
                return;
            }

            const targetChat = chat || { id: message.chat_id || message.chatId };

            if (isGroup) {
                startOrJoinGroupCall({ chatId: targetChat.id, video: isVideo });
                return;
            }

            const targetPhone = isOutgoing ? (chat?.other_participant?.phone_number || message.recipient_id) : message.sender_id;
            const targetRecipient = recipient || {
                phone_number: targetPhone,
                user_id: targetPhone,
                display_name: chat?.other_participant?.display_name || message.sender?.display_name || "Friend",
                avatar_url: chat?.other_participant?.avatar_url || message.sender?.avatar_url
            };

            if (isVideo) {
                startVideoCall({ chat: targetChat, recipient: targetRecipient });
            } else {
                startAudioCall({ chat: targetChat, recipient: targetRecipient });
            }
        };

        const callTitle = isGroup
            ? (isVideo ? "Group video call" : "Group voice call")
            : (isVideo ? "Video call" : "Voice call");

        return (
            <div
                className={`whatsapp-call-card ${isOutgoing ? "outgoing" : "incoming"} ${isMissedIncoming ? "is-missed" : ""}`}
                onClick={handleCallCardClick}
                style={{ cursor: "pointer" }}
                title={`Click to start ${callTitle.toLowerCase()}`}
            >
                <div className="call-card-icon-circle">
                    {isVideo ? (
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="23 7 16 12 23 17 23 7" />
                            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                    )}
                </div>
                <div className="call-card-details">
                    <div className="call-card-title">
                        {callTitle}
                    </div>
                    <div className="call-card-subtitle">
                        {statusText}
                    </div>
                </div>
            </div>
        );
    }

    let mediaUrl = (message.content || "").trim();
    let mediaCaption = message.caption || "";
    let extractedFilename = message.filename || message.file_name || "";

    if (mediaUrl.startsWith('{"url"')) {
        try {
            const parsed = JSON.parse(mediaUrl);
            mediaUrl = parsed.url || mediaUrl;
            if (parsed.caption) {
                mediaCaption = parsed.caption;
            }
            if (parsed.filename) {
                extractedFilename = parsed.filename;
            }
        } catch {
            // fallback
        }
    }

    const isImageUrl = (link) =>
        /\.(jpeg|jpg|gif|png|webp|svg)(\?.*)?$/i.test(link) ||
        link.includes("giphy.com") ||
        link.includes("cloudinary.com/bsli1e5w/image");

    const isAudioUrl = (link) =>
        /\.(mp3|wav|ogg|m4a|webm)(\?.*)?$/i.test(link) ||
        (link.includes("cloudinary.com") && (link.includes("audio") || link.includes("voice_note") || link.endsWith(".webm")));

    const isVideoUrl = (link) =>
        /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(link);

    const isPdfUrl = (link) =>
        /\.pdf(\?.*)?$/i.test(link) ||
        type === "DOCUMENT" ||
        type === "FILE" ||
        message?.file_type === "application/pdf" ||
        (extractedFilename && extractedFilename.toLowerCase().endsWith(".pdf")) ||
        (message?.filename && message.filename.toLowerCase().endsWith(".pdf")) ||
        (message?.file_name && message.file_name.toLowerCase().endsWith(".pdf")) ||
        link.includes("/raw/upload/");

    const handleOpenLightbox = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setLightboxOpen(true);
    };

    if (type === "IMAGE" || (type === "TEXT" && isImageUrl(mediaUrl))) {
        return (
            <div className="media-message-container">
                <div
                    className="message-image-link"
                    onClick={handleOpenLightbox}
                    style={{ cursor: "pointer" }}
                    title="Click to view image"
                >
                    <img
                        src={mediaUrl}
                        alt="Shared attachment"
                        className="message-image"
                        loading="lazy"
                        width="300"
                        height="200"
                        crossOrigin="anonymous"
                        referrerPolicy="no-referrer"
                        style={{ width: "100%", height: "auto", aspectRatio: "4 / 3", objectFit: "cover" }}
                    />
                </div>

                {mediaCaption && (
                    <p className="media-caption-text">{mediaCaption}</p>
                )}

                {lightboxOpen && (
                    <MediaLightboxModal
                        url={mediaUrl}
                        type="IMAGE"
                        message={{ ...message, caption: mediaCaption }}
                        onClose={() => setLightboxOpen(false)}
                    />
                )}
            </div>
        );
    }

    if (type === "VIDEO" || (type === "TEXT" && isVideoUrl(mediaUrl))) {
        return (
            <div className="media-message-container">
                <div
                    className="message-video-wrapper"
                    onClick={handleOpenLightbox}
                    style={{ cursor: "pointer" }}
                    title="Click to expand video"
                >
                    <video
                        className="message-video"
                        controls
                        preload="metadata"
                        src={mediaUrl}
                        onClick={(e) => {
                            // allow normal play/pause unless clicking video background container
                            e.stopPropagation();
                        }}
                    >
                        Your browser does not support video playback.
                    </video>
                </div>

                {mediaCaption && (
                    <p className="media-caption-text">{mediaCaption}</p>
                )}

                {lightboxOpen && (
                    <MediaLightboxModal
                        url={mediaUrl}
                        type="VIDEO"
                        message={{ ...message, caption: mediaCaption }}
                        onClose={() => setLightboxOpen(false)}
                    />
                )}
            </div>
        );
    }

    if (type === "AUDIO" || (type === "TEXT" && isAudioUrl(mediaUrl))) {
        return (
            <div className="media-message-container">
                <audio
                    className="message-audio"
                    controls
                    preload="metadata"
                    src={mediaUrl}
                >
                    Your browser does not support audio playback.
                </audio>
                {mediaCaption && (
                    <p className="media-caption-text">{mediaCaption}</p>
                )}
            </div>
        );
    }

    const isPdf = isPdfUrl(mediaUrl);

    if (type === "DOCUMENT" || type === "FILE" || (type === "TEXT" && isPdf)) {
        const rawName = extractedFilename || message?.filename || message?.file_name || message?.original_name || mediaUrl.split("/").pop()?.split("?")[0];
        const displayFilename = rawName && !rawName.match(/^[a-z0-9]{15,}$/i)
            ? rawName
            : (isPdf ? "Document.pdf" : "Attachment");

        return (
            <div className="media-message-container">
                <div
                    className="message-document"
                    onClick={handleOpenLightbox}
                    style={{ cursor: "pointer" }}
                    title="Click to preview document"
                >
                    <span className="doc-icon">{isPdf ? "📕" : "📄"}</span>
                    <div className="doc-meta">
                        <span className="doc-title">{displayFilename}</span>
                        <span className="doc-sub">{isPdf ? "PDF Document" : "Attachment"}</span>
                    </div>
                </div>

                {mediaCaption && (
                    <p className="media-caption-text">{mediaCaption}</p>
                )}

                {lightboxOpen && (
                    <MediaLightboxModal
                        url={mediaUrl}
                        type={isPdf ? "DOCUMENT" : "FILE"}
                        message={{ ...message, filename: displayFilename, caption: mediaCaption }}
                        onClose={() => setLightboxOpen(false)}
                    />
                )}
            </div>
        );
    }

    const renderTextWithLinks = (text) => {
        if (!text) return null;
        const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
        const parts = text.split(urlRegex);

        return parts.map((part, i) => {
            if (part.match(/^(https?:\/\/[^\s]+|www\.[^\s]+)$/i)) {
                const href = part.toLowerCase().startsWith("http") ? part : `https://${part}`;
                return (
                    <a
                        key={i}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="chat-message-link"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {part}
                    </a>
                );
            }
            return part;
        });
    };

    return (
        <p className="message-content">
            {renderTextWithLinks(message.content)}
        </p>
    );
}

export default MessageContent;