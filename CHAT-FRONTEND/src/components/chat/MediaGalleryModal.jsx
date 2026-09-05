import { useState, useMemo, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import "./MediaGalleryModal.css";
import useAuth from "../../hooks/useAuth";
import { useGetChatsQuery } from "../../api/chatApi";
import { useGetMessagesQuery, useLazyGetMessagesQuery } from "../../api/messageApi";
import { tokenService } from "../../services/tokenService";
import { API_URL } from "../../utils/constants";

// Local storage helper for "Delete for me"
export const getDeletedForMeSet = (userPhone) => {
    try {
        const key = `baat_cheet_deleted_for_me_${userPhone || "guest"}`;
        const raw = localStorage.getItem(key);
        return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
        return new Set();
    }
};

export const addDeletedForMeIds = (userPhone, messageIds) => {
    try {
        const key = `baat_cheet_deleted_for_me_${userPhone || "guest"}`;
        const set = getDeletedForMeSet(userPhone);
        messageIds.forEach((id) => set.add(Number(id)));
        localStorage.setItem(key, JSON.stringify(Array.from(set)));
        window.dispatchEvent(
            new CustomEvent("baat_cheet:deleted_for_me_updated", {
                detail: { messageIds },
            })
        );
    } catch (e) {
        console.error("Failed to persist deleted for me IDs:", e);
    }
};

const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

function getGroupLabel(dateStr) {
    if (!dateStr) return "EARLIER";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return "EARLIER";

    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();

    if (isToday) return "TODAY";
    if (isYesterday) return "YESTERDAY";

    const months = [
        "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
        "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
    ];
    return months[date.getMonth()] || "EARLIER";
}

function MediaGalleryModal({
    isOpen,
    onClose,
    chatId = null,
    contactName = "",
}) {
    const { user: currentUser } = useAuth();
    const [activeTab, setActiveTab] = useState("media"); // "media" | "docs" | "links"
    const [isGlobalMode, setIsGlobalMode] = useState(!chatId);

    // Header controls state
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showFilterMenu, setShowFilterMenu] = useState(false);

    const [sentByFilter, setSentByFilter] = useState("all"); // "all" | "you" | "others"
    const [sortByFilter, setSortByFilter] = useState("newest"); // "newest" | "oldest" | "largest"

    const [isSelectMode, setIsSelectMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState(new Set());

    const [lightboxItem, setLightboxItem] = useState(null);
    const filterMenuRef = useRef(null);

    // Keep isGlobalMode in sync when modal opens or chatId changes
    useEffect(() => {
        if (isOpen) {
            setIsGlobalMode(!chatId);
        }
    }, [isOpen, chatId]);

    // Track "Delete for me" IDs locally
    const [deletedForMeSet, setDeletedForMeSet] = useState(() =>
        getDeletedForMeSet(currentUser?.phone_number)
    );

    useEffect(() => {
        const handleStorageUpdate = () => {
            setDeletedForMeSet(getDeletedForMeSet(currentUser?.phone_number));
        };
        window.addEventListener("baat_cheet:deleted_for_me_updated", handleStorageUpdate);
        return () => {
            window.removeEventListener("baat_cheet:deleted_for_me_updated", handleStorageUpdate);
        };
    }, [currentUser?.phone_number]);

    // Close filter dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (filterMenuRef.current && !filterMenuRef.current.contains(e.target)) {
                setShowFilterMenu(false);
            }
        };
        if (showFilterMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showFilterMenu]);

    const [triggerGetMessages] = useLazyGetMessagesQuery();
    const [globalMessages, setGlobalMessages] = useState([]);

    // Fetch single chat messages or all user chats
    const { data: singleChatMessages = [] } = useGetMessagesQuery(
        { chatId, limit: 100 },
        { skip: !chatId || !isOpen }
    );

    const { data: allChatsData = [] } = useGetChatsQuery(undefined, {
        skip: !isOpen,
    });

    const chatIdsKey = useMemo(() => {
        if (!Array.isArray(allChatsData)) return "";
        return allChatsData.map((c) => c?.id).filter(Boolean).sort().join(",");
    }, [allChatsData]);

    // Fetch messages across all user chats when in Global Mode
    useEffect(() => {
        if (!isOpen || !isGlobalMode || !chatIdsKey) {
            if (!isGlobalMode) setGlobalMessages([]);
            return;
        }

        let isMounted = true;
        const fetchGlobalMessages = async () => {
            try {
                const ids = chatIdsKey.split(",");
                const fetchPromises = ids.map(async (id) => {
                    try {
                        const result = await triggerGetMessages(
                            { chatId: Number(id), limit: 100 },
                            true
                        ).unwrap();
                        return Array.isArray(result) ? result : [];
                    } catch {
                        return [];
                    }
                });

                const results = await Promise.all(fetchPromises);
                const combined = results.flat();

                if (isMounted) {
                    setGlobalMessages(combined);
                }
            } catch (err) {
                console.error("Error loading global media messages:", err);
            }
        };

        fetchGlobalMessages();

        return () => {
            isMounted = false;
        };
    }, [isOpen, isGlobalMode, chatIdsKey, triggerGetMessages]);

    // Standardize all messages into a unified list
    const rawAllMessages = useMemo(() => {
        if (!isOpen) return [];

        if (!isGlobalMode) {
            return Array.isArray(singleChatMessages) ? singleChatMessages : [];
        } else {
            return globalMessages;
        }
    }, [isOpen, isGlobalMode, singleChatMessages, globalMessages]);

    // Categorize messages into Media, Docs, and Links
    const categorizedData = useMemo(() => {
        const mediaList = [];
        const docsList = [];
        const linksList = [];

        rawAllMessages.forEach((msg) => {
            if (!msg || !msg.id) return;
            if (deletedForMeSet.has(Number(msg.id))) return;

            const contentStr = String(msg.content || msg.file_url || msg.url || "");
            const fileType = String(msg.file_type || msg.mime_type || "").toLowerCase();
            const msgType = String(msg.type || "").toUpperCase();

            // 1. Check for Media (Images & Videos)
            const isImage =
                msgType === "IMAGE" ||
                fileType.startsWith("image/") ||
                /\.(jpeg|jpg|png|gif|webp|svg)$/i.test(contentStr);

            const isVideo =
                msgType === "VIDEO" ||
                fileType.startsWith("video/") ||
                /\.(mp4|webm|mov|mkv)$/i.test(contentStr);

            if (isImage || isVideo) {
                mediaList.push({
                    ...msg,
                    mediaCategory: "MEDIA",
                    isVideo,
                    isImage,
                    url: msg.file_url || msg.media_url || msg.url || msg.content,
                });
                return;
            }

            // 2. Check for Docs (PDF, DOCX, TXT, ZIP, CSV, XLS)
            const isDoc =
                msgType === "FILE" ||
                msgType === "DOCUMENT" ||
                fileType.startsWith("application/") ||
                fileType.startsWith("text/") ||
                /\.(pdf|doc|docx|txt|xls|xlsx|zip|rar|csv)$/i.test(contentStr);

            if (isDoc) {
                docsList.push({
                    ...msg,
                    mediaCategory: "DOCS",
                    fileName: msg.file_name || contentStr.split("/").pop() || "Document",
                    fileSize: msg.file_size || 0,
                    url: msg.file_url || msg.url || msg.content,
                });
                return;
            }

            // 3. Check for Links in content
            const matches = contentStr.match(URL_REGEX);
            if (matches && matches.length > 0) {
                matches.forEach((extractedUrl, i) => {
                    linksList.push({
                        ...msg,
                        id: `${msg.id}_link_${i}`,
                        originalMsgId: msg.id,
                        mediaCategory: "LINKS",
                        extractedUrl,
                        url: extractedUrl,
                    });
                });
            }
        });

        return { mediaList, docsList, linksList };
    }, [rawAllMessages, deletedForMeSet]);

    // Active list based on selected Tab
    const currentTabList = useMemo(() => {
        let list = [];
        if (activeTab === "media") list = categorizedData.mediaList;
        else if (activeTab === "docs") list = categorizedData.docsList;
        else if (activeTab === "links") list = categorizedData.linksList;

        // Apply Sent By filter
        if (sentByFilter === "you") {
            list = list.filter((m) => m.sender_id === currentUser?.phone_number || m.sender?.phone_number === currentUser?.phone_number);
        } else if (sentByFilter === "others") {
            list = list.filter((m) => m.sender_id !== currentUser?.phone_number && m.sender?.phone_number !== currentUser?.phone_number);
        }

        // Apply Search query
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list.filter((m) =>
                [m.content, m.fileName, m.extractedUrl, m.sender_name, m.sender_id]
                    .filter(Boolean)
                    .some((val) => String(val).toLowerCase().includes(q))
            );
        }

        // Apply Sorting
        return [...list].sort((a, b) => {
            if (sortByFilter === "oldest") {
                return new Date(a.created_at || 0) - new Date(b.created_at || 0);
            }
            if (sortByFilter === "largest") {
                return (b.fileSize || b.file_size || 0) - (a.fileSize || a.file_size || 0);
            }
            // default: newest
            return new Date(b.created_at || 0) - new Date(a.created_at || 0);
        });
    }, [activeTab, categorizedData, sentByFilter, searchQuery, sortByFilter, currentUser?.phone_number]);

    // Group items by month/date header
    const groupedItems = useMemo(() => {
        const map = new Map();
        currentTabList.forEach((item) => {
            const label = getGroupLabel(item.created_at);
            if (!map.has(label)) {
                map.set(label, []);
            }
            map.get(label).push(item);
        });
        return Array.from(map.entries());
    }, [currentTabList]);

    // Selection handlers
    const toggleSelectItem = (id) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSelectAll = () => {
        if (selectedIds.size === currentTabList.length) {
            setSelectedIds(new Set());
        } else {
            const allIds = new Set(currentTabList.map((item) => item.originalMsgId || item.id));
            setSelectedIds(allIds);
        }
    };

    const handleDeleteSelectedForMe = () => {
        if (selectedIds.size === 0) return;
        const targetIds = Array.from(selectedIds);
        addDeletedForMeIds(currentUser?.phone_number, targetIds);
        setSelectedIds(new Set());
        setIsSelectMode(false);
    };

    if (!isOpen) return null;

    return (
        <div className="media-gallery-backdrop" onClick={onClose}>
            <div className="media-gallery-modal" onClick={(e) => e.stopPropagation()}>
                {/* Header Bar */}
                <header className="media-gallery-header">
                    <div className="media-gallery-header-left">
                        <button
                            type="button"
                            className="media-gallery-icon-btn back-btn"
                            onClick={() => {
                                if (isGlobalMode && chatId) {
                                    setIsGlobalMode(false);
                                } else {
                                    onClose();
                                }
                            }}
                            title={isGlobalMode && chatId ? "Back to chat media" : "Close"}
                        >
                            ←
                        </button>
                        <div className="media-gallery-title-area">
                            <h2>{isGlobalMode ? "Media" : "Media, links, and docs"}</h2>
                            <p className="media-gallery-subtitle">
                                {isGlobalMode ? "Media from all chats" : (contactName || "This chat")}
                            </p>
                        </div>
                    </div>

                    <div className="media-gallery-header-actions">
                        {/* Filter Menu Toggle */}
                        <div className="media-gallery-filter-wrap" ref={filterMenuRef}>
                            <button
                                type="button"
                                className={`media-gallery-icon-btn ${showFilterMenu ? "active" : ""}`}
                                onClick={() => setShowFilterMenu((prev) => !prev)}
                                title="Filter options"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="4" y1="6" x2="20" y2="6" />
                                    <line x1="4" y1="12" x2="20" y2="12" />
                                    <line x1="4" y1="18" x2="20" y2="18" />
                                </svg>
                            </button>

                            {showFilterMenu && (
                                <div className="media-gallery-filter-dropdown">
                                    <div className="filter-group">
                                        <span className="filter-group-label">Sent by</span>
                                        <label className="filter-radio-option" htmlFor="media-filter-sentby-all">
                                            <input
                                                id="media-filter-sentby-all"
                                                type="radio"
                                                name="sentBy"
                                                checked={sentByFilter === "all"}
                                                onChange={() => setSentByFilter("all")}
                                            />
                                            <span>All</span>
                                        </label>
                                        <label className="filter-radio-option" htmlFor="media-filter-sentby-you">
                                            <input
                                                id="media-filter-sentby-you"
                                                type="radio"
                                                name="sentBy"
                                                checked={sentByFilter === "you"}
                                                onChange={() => setSentByFilter("you")}
                                            />
                                            <span>You</span>
                                        </label>
                                        <label className="filter-radio-option" htmlFor="media-filter-sentby-others">
                                            <input
                                                id="media-filter-sentby-others"
                                                type="radio"
                                                name="sentBy"
                                                checked={sentByFilter === "others"}
                                                onChange={() => setSentByFilter("others")}
                                            />
                                            <span>Others</span>
                                        </label>
                                    </div>

                                    <div className="filter-divider" />

                                    <div className="filter-group">
                                        <span className="filter-group-label">Sort by</span>
                                        <label className="filter-radio-option" htmlFor="media-filter-sortby-newest">
                                            <input
                                                id="media-filter-sortby-newest"
                                                type="radio"
                                                name="sortBy"
                                                checked={sortByFilter === "newest"}
                                                onChange={() => setSortByFilter("newest")}
                                            />
                                            <span>Newest</span>
                                        </label>
                                        <label className="filter-radio-option" htmlFor="media-filter-sortby-oldest">
                                            <input
                                                id="media-filter-sortby-oldest"
                                                type="radio"
                                                name="sortBy"
                                                checked={sortByFilter === "oldest"}
                                                onChange={() => setSortByFilter("oldest")}
                                            />
                                            <span>Oldest</span>
                                        </label>
                                        <label className="filter-radio-option" htmlFor="media-filter-sortby-largest">
                                            <input
                                                id="media-filter-sortby-largest"
                                                type="radio"
                                                name="sortBy"
                                                checked={sortByFilter === "largest"}
                                                onChange={() => setSortByFilter("largest")}
                                            />
                                            <span>Largest</span>
                                        </label>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Select Mode Toggle */}
                        <button
                            type="button"
                            className={`media-gallery-icon-btn ${isSelectMode ? "active" : ""}`}
                            onClick={() => {
                                setIsSelectMode((prev) => !prev);
                                setSelectedIds(new Set());
                            }}
                            title="Select media"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </button>

                        {/* Trash Delete for Me button when selecting */}
                        {isSelectMode && selectedIds.size > 0 && (
                            <button
                                type="button"
                                className="media-gallery-icon-btn delete-btn"
                                onClick={handleDeleteSelectedForMe}
                                title={`Delete ${selectedIds.size} for me`}
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                            </button>
                        )}

                        {/* Close Modal Button */}
                        <button
                            type="button"
                            className="media-gallery-icon-btn close-btn"
                            onClick={onClose}
                            title="Close modal"
                        >
                            ✕
                        </button>
                    </div>
                </header>

                {/* Tabs Bar */}
                <div className="media-gallery-tabs">
                    <button
                        type="button"
                        className={`media-tab-btn ${activeTab === "media" ? "active" : ""}`}
                        onClick={() => setActiveTab("media")}
                    >
                        Media
                    </button>
                    <button
                        type="button"
                        className={`media-tab-btn ${activeTab === "docs" ? "active" : ""}`}
                        onClick={() => setActiveTab("docs")}
                    >
                        Docs
                    </button>
                    <button
                        type="button"
                        className={`media-tab-btn ${activeTab === "links" ? "active" : ""}`}
                        onClick={() => setActiveTab("links")}
                    >
                        Links
                    </button>
                </div>

                {/* Select Counter Banner */}
                {isSelectMode && (
                    <div className="media-select-bar">
                        <span>{selectedIds.size} Selected</span>
                        <button type="button" className="select-all-btn" onClick={handleSelectAll}>
                            {selectedIds.size === currentTabList.length ? "Deselect All" : "Select All"}
                        </button>
                    </div>
                )}

                {/* Main Content Area */}
                <div className="media-gallery-body">
                    {currentTabList.length === 0 ? (
                        <div className="media-gallery-empty">
                            <span>📂 No items found</span>
                        </div>
                    ) : (
                        groupedItems.map(([groupLabel, items]) => (
                            <div key={groupLabel} className="media-group-section">
                                <h3 className="media-group-header">{groupLabel}</h3>

                                {activeTab === "media" && (
                                    <div className="media-grid">
                                        {items.map((item) => {
                                            const itemId = item.originalMsgId || item.id;
                                            const isSelected = selectedIds.has(itemId);

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`media-grid-item ${isSelected ? "selected" : ""}`}
                                                    onClick={() => {
                                                        if (isSelectMode) toggleSelectItem(itemId);
                                                        else setLightboxItem(item);
                                                    }}
                                                >
                                                    {isSelectMode && (
                                                        <div className="media-checkbox">
                                                            {isSelected ? "✓" : ""}
                                                        </div>
                                                    )}

                                                    {item.isVideo ? (
                                                        <div className="media-video-container">
                                                            <video src={item.url} preload="metadata" />
                                                            <span className="video-duration-badge">
                                                                🎥 0:17
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <img
                                                            src={item.url}
                                                            alt="Shared Media"
                                                            crossOrigin="anonymous"
                                                            referrerPolicy="no-referrer"
                                                        />
                                                    )}

                                                    {isGlobalMode && item.sender_id && (
                                                        <span className="media-sender-tag">
                                                            {item.sender_name || item.sender_id}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {activeTab === "docs" && (
                                    <div className="docs-list">
                                        {items.map((item) => {
                                            const itemId = item.originalMsgId || item.id;
                                            const isSelected = selectedIds.has(itemId);

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`doc-item-card ${isSelected ? "selected" : ""}`}
                                                    onClick={() => {
                                                        if (isSelectMode) toggleSelectItem(itemId);
                                                    }}
                                                >
                                                    {isSelectMode && (
                                                        <div className="media-checkbox">
                                                            {isSelected ? "✓" : ""}
                                                        </div>
                                                    )}
                                                    <div className="doc-icon-wrapper">📄</div>
                                                    <div className="doc-info">
                                                        <strong className="doc-filename">{item.fileName}</strong>
                                                        <span className="doc-meta">
                                                            {item.fileSize ? `${Math.round(item.fileSize / 1024)} KB` : "Document"}
                                                        </span>
                                                    </div>
                                                    <a
                                                        href={item.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="doc-download-btn"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        ⬇️
                                                    </a>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {activeTab === "links" && (
                                    <div className="links-list">
                                        {items.map((item) => {
                                            const itemId = item.originalMsgId || item.id;
                                            const isSelected = selectedIds.has(itemId);

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`link-item-card ${isSelected ? "selected" : ""}`}
                                                    onClick={() => {
                                                        if (isSelectMode) toggleSelectItem(itemId);
                                                    }}
                                                >
                                                    {isSelectMode && (
                                                        <div className="media-checkbox">
                                                            {isSelected ? "✓" : ""}
                                                        </div>
                                                    )}
                                                    <div className="link-icon-wrapper">🔗</div>
                                                    <div className="link-info">
                                                        <a
                                                            href={item.extractedUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="link-url-text"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            {item.extractedUrl}
                                                        </a>
                                                        <span className="link-meta">
                                                            {item.sender_name || item.sender_id || "Shared link"}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>

                {/* Footer Banner - View media from all chats */}
                {!isGlobalMode && (
                    <footer className="media-gallery-footer">
                        <button
                            type="button"
                            className="global-media-btn"
                            onClick={() => setIsGlobalMode(true)}
                        >
                            🖼️ View media from all chats
                        </button>
                    </footer>
                )}
            </div>

            {/* Lightbox Preview Modal */}
            {lightboxItem && (
                <div className="media-lightbox-backdrop" onClick={() => setLightboxItem(null)}>
                    <div className="media-lightbox-content" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            className="media-lightbox-close"
                            onClick={() => setLightboxItem(null)}
                        >
                            ✕
                        </button>
                        {lightboxItem.isVideo ? (
                            <video src={lightboxItem.url} controls autoPlay className="lightbox-video" />
                        ) : (
                            <img src={lightboxItem.url} alt="Full Preview" className="lightbox-img" />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default MediaGalleryModal;
