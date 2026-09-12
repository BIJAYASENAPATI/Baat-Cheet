import { useSelector } from "react-redux";
import { useGetLatestMessageQuery } from "../../api/chatApi";
import { formatChatTimestamp } from "../../utils/dateHelpers";
import { getMessagePreviewData } from "../../utils/chatHelpers";

function MessageStatusIcon({ status }) {
    const s = String(status || "SENT").toUpperCase();
    if (s === "READ" || s === "SEEN") {
        return (
            <span className="chat-preview-tick tick-read" title="Read">
                <svg viewBox="0 0 16 11" width="15" height="11" fill="currentColor">
                    <path d="M11.07 1.05a.75.75 0 0 0-1.06 0L4.35 6.71 2.49 4.85a.75.75 0 0 0-1.06 1.06l2.39 2.39a.75.75 0 0 0 1.06 0l6.19-6.19a.75.75 0 0 0 0-1.06z" />
                    <path d="M14.94 1.05a.75.75 0 0 0-1.06 0l-5.66 5.66.53.53 5.13-5.13a.75.75 0 0 0 0-1.06z" />
                </svg>
            </span>
        );
    }
    if (s === "DELIVERED") {
        return (
            <span className="chat-preview-tick tick-delivered" title="Delivered">
                <svg viewBox="0 0 16 11" width="15" height="11" fill="currentColor">
                    <path d="M11.07 1.05a.75.75 0 0 0-1.06 0L4.35 6.71 2.49 4.85a.75.75 0 0 0-1.06 1.06l2.39 2.39a.75.75 0 0 0 1.06 0l6.19-6.19a.75.75 0 0 0 0-1.06z" />
                    <path d="M14.94 1.05a.75.75 0 0 0-1.06 0l-5.66 5.66.53.53 5.13-5.13a.75.75 0 0 0 0-1.06z" />
                </svg>
            </span>
        );
    }
    return (
        <span className="chat-preview-tick tick-sent" title="Sent">
            <svg viewBox="0 0 16 11" width="13" height="11" fill="currentColor">
                <path d="M11.07 1.05a.75.75 0 0 0-1.06 0L4.35 6.71 2.49 4.85a.75.75 0 0 0-1.06 1.06l2.39 2.39a.75.75 0 0 0 1.06 0l6.19-6.19a.75.75 0 0 0 0-1.06z" />
            </svg>
        </span>
    );
}

function MessageMediaIcon({ mediaType, callType }) {
    switch (mediaType) {
        case "IMAGE":
            return (
                <span className="chat-preview-media-icon" title="Photo">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M10.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
                        <path d="M2 4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1.172a2 2 0 0 1-1.414-.586l-.828-.828A2 2 0 0 0 9.172 2H6.828a2 2 0 0 0-1.414.586l-.828.828A2 2 0 0 1 3.172 4H2zm.5 2a.5.5 0 1 1 0-1 .5.5 0 0 1 0 1zm9 2.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0z" />
                    </svg>
                </span>
            );
        case "VIDEO":
            return (
                <span className="chat-preview-media-icon" title="Video">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M0 4.5A1.5 1.5 0 0 1 1.5 3h7A1.5 1.5 0 0 1 10 4.5v7A1.5 1.5 0 0 1 8.5 13h-7A1.5 1.5 0 0 1 0 11.5v-7z" />
                        <path d="M12.5 5.06a.5.5 0 0 0-.75-.433L10 5.64v4.72l1.75 1.013a.5.5 0 0 0 .75-.433V5.06z" />
                    </svg>
                </span>
            );
        case "AUDIO":
            return (
                <span className="chat-preview-media-icon" title="Audio">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V14h2a.5.5 0 0 1 0 1h-5a.5.5 0 0 1 0-1h2v-1.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z" />
                        <path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1z" />
                    </svg>
                </span>
            );
        case "DOCUMENT":
            return (
                <span className="chat-preview-media-icon" title="Document">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M14 4.5V14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2h5.5L14 4.5zm-3 0A1.5 1.5 0 0 1 9.5 3V1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V4.5h-2z" />
                    </svg>
                </span>
            );
        case "LOCATION":
            return (
                <span className="chat-preview-media-icon" title="Location">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M8 16s6-5.686 6-10A6 6 0 0 0 2 6c0 4.314 6 10 6 10zm0-7a3 3 0 1 1 0-6 3 3 0 0 1 0 6z" />
                    </svg>
                </span>
            );
        case "DELETED":
            return (
                <span className="chat-preview-media-icon deleted" title="Deleted">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z" />
                        <path d="M4.646 4.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708z" />
                    </svg>
                </span>
            );
        case "CALL":
            return (
                <span className="chat-preview-media-icon" title="Call">
                    {callType === "VIDEO" ? (
                        <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                            <path d="M0 4.5A1.5 1.5 0 0 1 1.5 3h7A1.5 1.5 0 0 1 10 4.5v7A1.5 1.5 0 0 1 8.5 13h-7A1.5 1.5 0 0 1 0 11.5v-7z" />
                            <path d="M12.5 5.06a.5.5 0 0 0-.75-.433L10 5.64v4.72l1.75 1.013a.5.5 0 0 0 .75-.433V5.06z" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                            <path d="M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.483.484-.661 1.169-.45 1.77a17.568 17.568 0 0 0 4.168 6.608 17.569 17.569 0 0 0 6.608 4.168c.601.211 1.286.033 1.77-.45l1.034-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.794a.678.678 0 0 0-.58-.122l-2.19.547a1.745 1.745 0 0 1-1.657-.459L5.47 8.046a1.745 1.745 0 0 1-.46-1.657l.548-2.19a.678.678 0 0 0-.122-.58L3.654 1.328z" />
                        </svg>
                    )}
                </span>
            );
        case "POLL":
            return (
                <span className="chat-preview-media-icon" title="Poll">
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M4 11H2v3h2v-3zm5-4H7v7h2V7zm5-5h-2v12h2V2z" />
                    </svg>
                </span>
            );
        default:
            return null;
    }
}

function ChatLastMessage({
    chatId,
}) {
    const { user } = useSelector((state) => state.auth || {});
    const {
        currentData: message,
        isLoading,
        isError,
    } = useGetLatestMessageQuery(
        chatId,
        {
            skip: !chatId,
        }
    );

    if (isLoading) {
        return (
            <p className="chat-list-subtitle">
                Loading...
            </p>
        );
    }

    if (isError) {
        return (
            <p className="chat-list-subtitle">
                Unable to load preview
            </p>
        );
    }

    if (!message) {
        return (
            <p className="chat-list-subtitle">
                No messages yet
            </p>
        );
    }

    const preview = getMessagePreviewData(message, user);

    return (
        <div className="chat-last-message-row">
            <p className="chat-list-subtitle">
                <span className="chat-preview-content">
                    {preview.showTick && <MessageStatusIcon status={preview.tickStatus} />}
                    {preview.mediaType !== "TEXT" && (
                        <MessageMediaIcon mediaType={preview.mediaType} callType={preview.callType} />
                    )}
                    <span className={`chat-preview-label-text ${preview.isDeleted ? "deleted-text" : ""}`}>
                        {preview.text}
                    </span>
                </span>
            </p>

            {message?.created_at && (
                <span className="chat-list-time">
                    {formatChatTimestamp(message.created_at)}
                </span>
            )}
        </div>
    );
}

export default ChatLastMessage;
