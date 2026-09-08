import {
    useState,
    useRef,
    useEffect,
} from "react";
import "./MessageComposer.css";
import MediaPickerPopover from "./MediaPickerPopover";
import LocationShareModal from "./LocationShareModal";
import CreatePollModal from "./CreatePollModal";

import {
    formatFileSize,
} from "../../utils/fileHelpers";

import {
    getMessageLabel,
} from "../../utils/chatHelpers";

const MAX_MEDIA_SIZE = 25 * 1024 * 1024; // 25 MB

const EMOJI_LIST = [
    "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇",
    "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚",
    "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩",
    "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "😣", "😖",
    "😫", "😩", "🥺", "😢", "😭", "😮‍💨", "😤", "😠", "😡", "🤬",
    "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗",
    "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😯",
    "👍", "👎", "👌", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉",
    "👆", "👇", "👋", "🤚", "✋", "👏", "🙌", "👐", "🤲", "🤝",
    "🙏", "✍️", "💪", "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤",
    "🤍", "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝",
    "🔥", "✨", "🌟", "💫", "💥", "💯", "🎉", "🎊"
];

const ATTACH_ITEMS = [
    {
        id: "document",
        label: "Document",
        iconColor: "#7f66ff",
        bgColor: "rgba(127, 102, 255, 0.18)",
        accept: ".pdf,.doc,.docx,.txt,.xls,.xlsx,.zip,.rar,.csv",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
            </svg>
        ),
    },
    {
        id: "photos_videos",
        label: "Photos & videos",
        iconColor: "#007bfc",
        bgColor: "rgba(0, 123, 252, 0.18)",
        accept: "image/*,video/*",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
            </svg>
        ),
    },
    {
        id: "camera",
        label: "Camera",
        iconColor: "#ec407a",
        bgColor: "rgba(236, 64, 122, 0.18)",
        accept: "image/*",
        capture: "environment",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z" />
            </svg>
        ),
    },
    {
        id: "audio",
        label: "Audio",
        iconColor: "#ff8f00",
        bgColor: "rgba(255, 143, 0, 0.18)",
        accept: "audio/*",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
        ),
    },
    {
        id: "contact",
        label: "Contact",
        iconColor: "#00b0ff",
        bgColor: "rgba(0, 176, 255, 0.18)",
        accept: null,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
        ),
    },
    {
        id: "poll",
        label: "Poll",
        iconColor: "#ffb300",
        bgColor: "rgba(255, 179, 0, 0.18)",
        accept: null,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" />
            </svg>
        ),
    },
    {
        id: "location",
        label: "Location",
        iconColor: "#f43f5e",
        bgColor: "rgba(244, 63, 94, 0.18)",
        accept: null,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
            </svg>
        ),
    },
];

const PlusIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19 11h-6V5a1 1 0 0 0-2 0v6H5a1 1 0 0 0 0 2h6v6a1 1 0 0 0 2 0v-6h6a1 1 0 0 0 0-2z" />
    </svg>
);

const EmojiIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.418 0-8-3.582-8-8s3.582-8 8-8 8 3.582 8 8-3.582 8-8 8zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm-7.53 4.25a.75.75 0 0 0 1.06 1.06 4.5 4.5 0 0 0 5.94 0 .75.75 0 0 0-1.06-1.06 3 3 0 0 1-3.88 0z" />
    </svg>
);

const MicIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
    </svg>
);

const SendIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
    </svg>
);

const TrashIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
    </svg>
);

function MessageComposer({
    onSend,
    onTyping,
    onStopTyping,
    replyingTo = null,
    onCancelReply,
    disabled = false,
    onSendLocation,
    onShareLiveLocation,
    isGroup = false,
    onSendPoll,
}) {
    const [content, setContent] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);
    const [fileError, setFileError] = useState("");
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [showPollModal, setShowPollModal] = useState(false);

    const [showCameraModal, setShowCameraModal] = useState(false);
    const [cameraStream, setCameraStream] = useState(null);
    const [cameraError, setCameraError] = useState("");
    const [capturedPhotoUrl, setCapturedPhotoUrl] = useState(null);
    const [capturedFile, setCapturedFile] = useState(null);

    // Voice Note Recording State & Refs
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);

    const typingTimeoutRef = useRef(null);
    const fileErrorTimeoutRef = useRef(null);
    const fileInputRef = useRef(null);
    const inputRef = useRef(null);
    const wrapperRef = useRef(null);
    const videoRef = useRef(null);

    const audioStreamRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const recordingTimerRef = useRef(null);

    const triggerFileError = (msg) => {
        setFileError(msg);
        if (fileErrorTimeoutRef.current) {
            clearTimeout(fileErrorTimeoutRef.current);
        }
        fileErrorTimeoutRef.current = setTimeout(() => {
            setFileError("");
        }, 5000);
    };

    const clearFileError = () => {
        setFileError("");
        if (fileErrorTimeoutRef.current) {
            clearTimeout(fileErrorTimeoutRef.current);
        }
    };

    // Voice Note Handlers
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioStreamRef.current = stream;
            audioChunksRef.current = [];

            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.start(100);
            setIsRecording(true);
            setRecordingTime(0);

            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
            }
            recordingTimerRef.current = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        } catch (err) {
            console.error("Microphone access error:", err);
            triggerFileError("Microphone access is required to record voice notes.");
        }
    };

    const cancelRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
            mediaRecorderRef.current.stop();
        }
        if (audioStreamRef.current) {
            audioStreamRef.current.getTracks().forEach((track) => track.stop());
            audioStreamRef.current = null;
        }
        if (recordingTimerRef.current) {
            clearInterval(recordingTimerRef.current);
            recordingTimerRef.current = null;
        }
        setIsRecording(false);
        setRecordingTime(0);
        audioChunksRef.current = [];
    };

    const stopAndSendRecording = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state === "inactive") {
            return;
        }

        mediaRecorderRef.current.onstop = async () => {
            const mimeType = MediaRecorder.isTypeSupported("audio/webm")
                ? "audio/webm"
                : "audio/ogg";
            const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
            const ext = mimeType.includes("webm") ? "webm" : "ogg";
            const audioFile = new File([audioBlob], `voice_note_${Date.now()}.${ext}`, {
                type: mimeType,
            });

            if (audioStreamRef.current) {
                audioStreamRef.current.getTracks().forEach((track) => track.stop());
                audioStreamRef.current = null;
            }
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
                recordingTimerRef.current = null;
            }

            setIsRecording(false);
            setRecordingTime(0);
            audioChunksRef.current = [];

            await onSend?.("", replyingTo?.id || null, audioFile);
            onCancelReply?.();
        };

        mediaRecorderRef.current.stop();
    };

    const formatRecordingTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
    };

    const openCamera = async () => {
        setCameraError("");
        setCapturedPhotoUrl(null);
        setCapturedFile(null);
        setShowCameraModal(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
            });
            setCameraStream(stream);
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error("Camera access error:", err);
            setCameraError(
                "Camera access denied or unavailable. Please grant camera permission in your browser."
            );
        }
    };

    const closeCamera = () => {
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
        }
        setCameraStream(null);
        setShowCameraModal(false);
        setCapturedPhotoUrl(null);
        setCapturedFile(null);
    };

    const takePhoto = () => {
        if (!videoRef.current) return;
        const video = videoRef.current;
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
            (blob) => {
                if (blob) {
                    const file = new File([blob], `camera_photo_${Date.now()}.jpg`, {
                        type: "image/jpeg",
                    });
                    const previewUrl = URL.createObjectURL(blob);
                    setCapturedPhotoUrl(previewUrl);
                    setCapturedFile(file);

                    if (cameraStream) {
                        cameraStream.getTracks().forEach((t) => t.stop());
                        setCameraStream(null);
                    }
                }
            },
            "image/jpeg",
            0.9
        );
    };

    const handleUsePhoto = () => {
        if (capturedFile) {
            setSelectedFile(capturedFile);
        }
        closeCamera();
    };

    const handleInputChange = (event) => {
        const val = event.target.value;
        setContent(val);

        if (onTyping) {
            onTyping();

            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }

            typingTimeoutRef.current = setTimeout(() => {
                onStopTyping?.();
            }, 1500);
        }
    };

    const handleFileSelect = (event) => {
        const file = event.target.files?.[0];
        clearFileError();

        if (!file) {
            return;
        }

        if (file.size > MAX_MEDIA_SIZE) {
            triggerFileError("File must be 25 MB or smaller.");
            event.target.value = "";
            return;
        }

        setSelectedFile(file);
        event.target.value = "";
    };

    const handleAttachItemClick = (item) => {
        setShowAttachMenu(false);
        if (item.id === "camera") {
            openCamera();
            return;
        }
        if (item.id === "location") {
            setShowLocationModal(true);
            return;
        }
        if (item.id === "poll") {
            setShowPollModal(true);
            return;
        }
        if (item.accept) {
            if (fileInputRef.current) {
                fileInputRef.current.accept = item.accept;
                if (item.capture) {
                    fileInputRef.current.setAttribute("capture", item.capture);
                } else {
                    fileInputRef.current.removeAttribute("capture");
                }
                fileInputRef.current.click();
            }
        }
    };

    const handleBlur = () => {
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        onStopTyping?.();
    };

    const handleSelectEmoji = (emoji) => {
        setContent((prev) => prev + emoji);
        inputRef.current?.focus();
    };

    const handleSelectGif = (gifUrl) => {
        onSend?.(gifUrl, replyingTo?.id || null, null);
        setShowEmojiPicker(false);
        onCancelReply?.();
    };

    const handleSelectSticker = (stickerUrl) => {
        onSend?.(stickerUrl, replyingTo?.id || null, null);
        setShowEmojiPicker(false);
        onCancelReply?.();
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        onStopTyping?.();

        const normalized = content.trim();

        if ((!normalized && !selectedFile) || disabled) {
            return;
        }

        const sent = await onSend?.(
            normalized,
            replyingTo?.id || null,
            selectedFile
        );

        if (sent !== false) {
            setContent("");
            setSelectedFile(null);
            clearFileError();
            setShowEmojiPicker(false);
            setShowAttachMenu(false);
            onCancelReply?.();
        }
    };

    useEffect(() => {
        // Auto-focus input field on composer mount
        const timer = setTimeout(() => {
            if (inputRef.current) {
                inputRef.current.focus();
            }
        }, 150);

        const handleClickOutside = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setShowEmojiPicker(false);
                setShowAttachMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("mousedown", handleClickOutside);
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
            if (fileErrorTimeoutRef.current) {
                clearTimeout(fileErrorTimeoutRef.current);
            }
            if (audioStreamRef.current) {
                audioStreamRef.current.getTracks().forEach((track) => track.stop());
            }
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
            }
        };
    }, []);

    const hasTextOrFile = Boolean(content.trim() || selectedFile);

    return (
        <div className="message-composer-wrapper" ref={wrapperRef}>
            {replyingTo && (
                <div className="reply-preview-banner">
                    <div className="reply-preview-info">
                        <span className="reply-label">
                            Replying to {replyingTo.sender?.display_name || replyingTo.sender_id}
                        </span>
                        <p className="reply-content">
                            {getMessageLabel(replyingTo)}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="cancel-reply-btn"
                        onClick={onCancelReply}
                        aria-label="Cancel reply"
                    >
                        ✕
                    </button>
                </div>
            )}

            {selectedFile && (
                <div className="selected-file-preview">
                    <div className="selected-file-info">
                        <span className="file-icon">📎</span>
                        <strong className="file-name">{selectedFile.name}</strong>
                        <span className="file-size">{formatFileSize(selectedFile.size)}</span>
                    </div>
                    <button
                        type="button"
                        className="remove-file-btn"
                        onClick={() => setSelectedFile(null)}
                        aria-label="Remove attachment"
                    >
                        ×
                    </button>
                </div>
            )}

            {fileError && (
                <div className="composer-file-error" role="alert">
                    <span className="composer-file-error-text">{fileError}</span>
                    <button
                        type="button"
                        className="dismiss-error-btn"
                        onClick={clearFileError}
                        aria-label="Close error message"
                    >
                        ✕
                    </button>
                </div>
            )}

            {showAttachMenu && (
                <>
                    <div
                        className="composer-popover-backdrop"
                        onClick={() => setShowAttachMenu(false)}
                    />
                    <div className="composer-attach-popover">
                        {ATTACH_ITEMS.filter((item) => (item.id === "poll" ? isGroup : true)).map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className="composer-attach-item"
                                onClick={() => handleAttachItemClick(item)}
                            >
                                <span
                                    className="composer-attach-icon-wrapper"
                                    style={{ color: item.iconColor, backgroundColor: item.bgColor }}
                                >
                                    {item.icon}
                                </span>
                                <span>{item.label}</span>
                            </button>
                        ))}
                    </div>
                </>
            )}

            {showEmojiPicker && (
                <>
                    <div
                        className="composer-popover-backdrop"
                        onClick={() => setShowEmojiPicker(false)}
                    />
                    <MediaPickerPopover
                        onSelectEmoji={handleSelectEmoji}
                        onSelectGif={handleSelectGif}
                        onSelectSticker={handleSelectSticker}
                    />
                </>
            )}

            {isRecording ? (
                <div className="voice-recording-bar">
                    <button
                        type="button"
                        className="voice-trash-btn"
                        onClick={cancelRecording}
                        title="Cancel Recording"
                        aria-label="Cancel Recording"
                    >
                        <TrashIcon />
                    </button>

                    <div className="voice-recording-info">
                        <span className="recording-pulsing-dot" />
                        <span className="recording-timer">{formatRecordingTime(recordingTime)}</span>
                    </div>

                    <button
                        type="button"
                        className="composer-send-btn voice-send-btn"
                        onClick={stopAndSendRecording}
                        title="Send Voice Note"
                        aria-label="Send Voice Note"
                    >
                        <SendIcon />
                    </button>
                </div>
            ) : (
                <form
                    className="message-composer-pill"
                    onSubmit={handleSubmit}
                >
                    <input
                        ref={fileInputRef}
                        id="chat-file-attachment-input"
                        name="fileAttachment"
                        type="file"
                        className="message-file-input"
                        accept="image/*,video/*,audio/*,application/pdf"
                        onChange={handleFileSelect}
                    />

                    <button
                        type="button"
                        className={`composer-icon-btn composer-plus-btn ${showAttachMenu ? "active" : ""}`}
                        onClick={() => {
                            setShowAttachMenu((prev) => !prev);
                            setShowEmojiPicker(false);
                        }}
                        disabled={disabled}
                        title="Attach"
                        aria-label="Attach menu"
                    >
                        <PlusIcon />
                    </button>

                    <button
                        type="button"
                        className={`composer-icon-btn composer-emoji-btn ${showEmojiPicker ? "active" : ""}`}
                        onClick={() => {
                            setShowEmojiPicker((prev) => !prev);
                            setShowAttachMenu(false);
                        }}
                        disabled={disabled}
                        title="Emoji"
                        aria-label="Emoji picker"
                    >
                        <EmojiIcon />
                    </button>

                    <input
                        ref={inputRef}
                        id="chat-message-text-input"
                        name="messageText"
                        type="text"
                        className="composer-text-input"
                        value={content}
                        onChange={handleInputChange}
                        onBlur={handleBlur}
                        placeholder={selectedFile ? "Add a caption..." : "Type a message"}
                        disabled={disabled}
                        autoComplete="off"
                    />

                    {hasTextOrFile ? (
                        <button
                            type="submit"
                            className="composer-send-btn"
                            disabled={disabled}
                            title="Send message"
                            aria-label="Send message"
                        >
                            <SendIcon />
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="composer-icon-btn composer-mic-btn"
                            onClick={startRecording}
                            disabled={disabled}
                            title="Voice message"
                            aria-label="Voice message"
                        >
                            <MicIcon />
                        </button>
                    )}
                </form>
            )}

            {/* Location Share Modal */}
            {showLocationModal && (
                <LocationShareModal
                    onClose={() => setShowLocationModal(false)}
                    onSendLocation={(locData) => {
                        onSendLocation?.(locData);
                    }}
                    onShareLiveLocation={(locData) => {
                        onShareLiveLocation?.(locData);
                    }}
                />
            )}

            {/* Create Poll Modal */}
            {showPollModal && (
                <CreatePollModal
                    isOpen={showPollModal}
                    onClose={() => setShowPollModal(false)}
                    onSubmit={(pollData) => {
                        onSendPoll?.(pollData);
                    }}
                />
            )}

            {/* Live Camera Modal Overlay */}
            {showCameraModal && (
                <div className="camera-modal-backdrop" onClick={closeCamera}>
                    <div className="camera-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="camera-modal-header">
                            <h3>Take Photo</h3>
                            <button
                                type="button"
                                className="camera-close-btn"
                                onClick={closeCamera}
                                aria-label="Close camera"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="camera-modal-body">
                            {cameraError ? (
                                <div className="camera-error-box">
                                    <p>{cameraError}</p>
                                    <button
                                        type="button"
                                        className="camera-btn-primary"
                                        onClick={openCamera}
                                    >
                                        Try Again
                                    </button>
                                </div>
                            ) : capturedPhotoUrl ? (
                                <div className="camera-preview-container">
                                    <img
                                        src={capturedPhotoUrl}
                                        alt="Captured photo preview"
                                        className="captured-photo-img"
                                    />
                                </div>
                            ) : (
                                <div className="camera-video-container">
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        playsInline
                                        className="camera-video-stream"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="camera-modal-footer">
                            {capturedPhotoUrl ? (
                                <div className="camera-actions-row">
                                    <button
                                        type="button"
                                        className="camera-btn-secondary"
                                        onClick={openCamera}
                                    >
                                        Retake
                                    </button>
                                    <button
                                        type="button"
                                        className="camera-btn-primary"
                                        onClick={handleUsePhoto}
                                    >
                                        Attach Photo
                                    </button>
                                </div>
                            ) : (
                                !cameraError && (
                                    <button
                                        type="button"
                                        className="camera-shutter-btn"
                                        onClick={takePhoto}
                                        title="Take Photo"
                                    >
                                        <span className="shutter-inner" />
                                    </button>
                                )
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MessageComposer;
