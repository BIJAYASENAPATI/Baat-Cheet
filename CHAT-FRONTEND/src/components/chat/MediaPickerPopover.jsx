import React, { useState } from "react";
import "./MediaPickerPopover.css";

const EMOJI_CATEGORIES = [
    { id: "smileys", icon: "😃", label: "Smileys" },
    { id: "gestures", icon: "👍", label: "Gestures & Hearts" },
    { id: "animals", icon: "🐱", label: "Animals" },
    { id: "food", icon: "🍕", label: "Food" },
    { id: "objects", icon: "💡", label: "Objects" },
];

const EMOJI_DATA = {
    smileys: [
        "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰",
        "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏",
        "😒", "😞", "😔", "😟", "😕", "🙁", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😮‍💨", "😤", "😠",
        "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥"
    ],
    gestures: [
        "👍", "👎", "👌", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "👇", "👋", "🤚", "✋", "👏",
        "🙌", "👐", "🤲", "🤝", "🙏", "✍️", "💪", "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎",
        "💔", "❣️", "💕", "💞", "💓", "💗", "💖", "💘", "💝", "🔥", "✨", "🌟", "💫", "💥", "💯", "🎉"
    ],
    animals: [
        "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔",
        "🐧", "🐦", "🐤", "🦆", "🦅", "🦉", "🦇", "🐺", "🐗", "🐴", "🦄", "🐝", "🐛", "🦋", "🐌", "🐞"
    ],
    food: [
        "🍏", "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🫐", "🍈", "🍒", "🍑", "🥭", "🍍", "🥥",
        "🥝", "🍅", "🥑", "🥦", "🥒", "🌽", "🥐", "🥯", "🍞", "🧀", "🍳", "🥞", "🧇", "🥓", "🥩", "🍗",
        "🍔", "🍟", "🍕", "🌭", "🥪", "🌮", "🌯", "🥗", "🥘", "🍝", "🍜", "🍲", "🍣", "🍱", "🍦", "🍰"
    ],
    objects: [
        "📱", "💻", "⌨️", "🖥️", "📷", "🎥", "📺", "📻", "⏰", "💡", "🔑", "🔒", "🔓", "⚙️", "💣", "🛡️",
        "⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🥏", "🎱", "🏓", "🏸", "🥊", "🚗", "🚕", "🚙", "🚌"
    ]
};

const GIF_CATEGORIES = [
    { id: "trending", icon: "📈", label: "Trending" },
    { id: "reaction", icon: "😃", label: "Reaction" },
    { id: "love", icon: "❤️", label: "Love" },
    { id: "sad", icon: "😞", label: "Sad" },
    { id: "dance", icon: "💃", label: "Dance" }
];

const GIF_DATA = [
    {
        id: "gif1",
        title: "Shabaash / Celebrating",
        category: "trending",
        url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMjJuazJ4ZW5oMGRicmszOHd4ZWwxbzU4OWc1M3RndXpzNnd4bnE5YyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l3V0lsG32NzCc0VKg/giphy.gif"
    },
    {
        id: "gif2",
        title: "We Love You",
        category: "love",
        url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMmZ1ZnBndnNkbzlmcmlrbWhqOWp5NDkzbWFidGVyYjJrbndyZnV5NSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/26fldmIP6wJr91JAI/giphy.gif"
    },
    {
        id: "gif3",
        title: "Good Morning",
        category: "trending",
        url: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExODg1ZjgyOGRhbmtteG43dmdwZnNrbzZ6bm1pZG0yYWJmbTNma3k1NSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0xezQGU5xCDJuCPe/giphy.gif"
    },
    {
        id: "gif4",
        title: "How Romantic",
        category: "love",
        url: "https://media.giphy.com/media/26hpKMTa5HgdSMhRC/giphy.gif"
    },
    {
        id: "gif5",
        title: "Laughing / Haha",
        category: "reaction",
        url: "https://media.giphy.com/media/10JhvoUG6JHEXU/giphy.gif"
    },
    {
        id: "gif6",
        title: "Dancing Party",
        category: "dance",
        url: "https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif"
    },
    {
        id: "gif7",
        title: "Mind Blown",
        category: "reaction",
        url: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif"
    },
    {
        id: "gif8",
        title: "Thumbs Up",
        category: "reaction",
        url: "https://media.giphy.com/media/111ebonMs923m0/giphy.gif"
    },
    {
        id: "gif9",
        title: "Sad Crying",
        category: "sad",
        url: "https://media.giphy.com/media/d2lcHJTG5Tscg/giphy.gif"
    },
    {
        id: "gif10",
        title: "Applaud Clapping",
        category: "trending",
        url: "https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif"
    }
];

const STICKER_CATEGORIES = [
    { id: "all", icon: "🔥", label: "All" },
    { id: "cute", icon: "🐱", label: "Cute" },
    { id: "reaction", icon: "😎", label: "Reaction" },
    { id: "love", icon: "❤️", label: "Love" }
];

const STICKER_DATA = [
    {
        id: "stk1",
        title: "Cute Cat",
        category: "cute",
        url: "https://cdn-icons-png.flaticon.com/512/616/616408.png"
    },
    {
        id: "stk2",
        title: "Happy Dog",
        category: "cute",
        url: "https://cdn-icons-png.flaticon.com/512/616/616430.png"
    },
    {
        id: "stk3",
        title: "Cool Glasses",
        category: "reaction",
        url: "https://cdn-icons-png.flaticon.com/512/4140/4140048.png"
    },
    {
        id: "stk4",
        title: "Fire Flame",
        category: "reaction",
        url: "https://cdn-icons-png.flaticon.com/512/785/785116.png"
    },
    {
        id: "stk5",
        title: "Party Celebration",
        category: "reaction",
        url: "https://cdn-icons-png.flaticon.com/512/3159/3159066.png"
    },
    {
        id: "stk6",
        title: "Love Heart",
        category: "love",
        url: "https://cdn-icons-png.flaticon.com/512/2107/2107845.png"
    },
    {
        id: "stk7",
        title: "Laughing Face",
        category: "reaction",
        url: "https://cdn-icons-png.flaticon.com/512/742/742751.png"
    },
    {
        id: "stk8",
        title: "Mind Blown",
        category: "reaction",
        url: "https://cdn-icons-png.flaticon.com/512/742/742752.png"
    }
];

function MediaPickerPopover({ onSelectEmoji, onSelectGif, onSelectSticker }) {
    const [pickerTab, setPickerTab] = useState("emoji"); // "emoji" | "gif" | "sticker"
    const [selectedCategory, setSelectedCategory] = useState("smileys");
    const [selectedGifCat, setSelectedGifCat] = useState("trending");
    const [selectedStickerCat, setSelectedStickerCat] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");

    // Emojis Filter
    const activeEmojis = EMOJI_DATA[selectedCategory] || EMOJI_DATA.smileys;
    const filteredEmojis = searchTerm.trim()
        ? Object.values(EMOJI_DATA)
              .flat()
              .filter((e) => e.includes(searchTerm.trim()))
        : activeEmojis;

    // GIFs Filter
    const filteredGifs = GIF_DATA.filter((gif) => {
        const matchesCat = selectedGifCat === "trending" ? true : gif.category === selectedGifCat;
        const matchesSearch = searchTerm.trim()
            ? gif.title.toLowerCase().includes(searchTerm.toLowerCase().trim())
            : true;
        return matchesCat && matchesSearch;
    });

    // Stickers Filter
    const filteredStickers = STICKER_DATA.filter((stk) => {
        const matchesCat = selectedStickerCat === "all" ? true : stk.category === selectedStickerCat;
        const matchesSearch = searchTerm.trim()
            ? stk.title.toLowerCase().includes(searchTerm.toLowerCase().trim())
            : true;
        return matchesCat && matchesSearch;
    });

    return (
        <div className="media-picker-popover">
            {/* Top Category Sub-Navigation */}
            <div className="media-picker-categories">
                {pickerTab === "emoji" &&
                    EMOJI_CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            type="button"
                            className={`category-tab-btn ${selectedCategory === cat.id ? "active" : ""}`}
                            onClick={() => setSelectedCategory(cat.id)}
                            title={cat.label}
                        >
                            <span>{cat.icon}</span>
                        </button>
                    ))}

                {pickerTab === "gif" &&
                    GIF_CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            type="button"
                            className={`category-tab-btn ${selectedGifCat === cat.id ? "active" : ""}`}
                            onClick={() => setSelectedGifCat(cat.id)}
                            title={cat.label}
                        >
                            <span>{cat.icon}</span>
                        </button>
                    ))}

                {pickerTab === "sticker" &&
                    STICKER_CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            type="button"
                            className={`category-tab-btn ${selectedStickerCat === cat.id ? "active" : ""}`}
                            onClick={() => setSelectedStickerCat(cat.id)}
                            title={cat.label}
                        >
                            <span>{cat.icon}</span>
                        </button>
                    ))}
            </div>

            {/* Search Input Bar */}
            <div className="media-picker-search-box">
                <div className="media-search-input-wrapper">
                    <span className="search-icon">🔍</span>
                    <input
                        id="media-picker-search-input"
                        name="mediaPickerSearch"
                        type="text"
                        className="media-search-input"
                        placeholder={
                            pickerTab === "emoji"
                                ? "Search Emojis..."
                                : pickerTab === "gif"
                                ? "Search GIFs via GIPHY..."
                                : "Search Stickers..."
                        }
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        autoComplete="off"
                    />
                </div>
            </div>

            {/* Main Content Scroll Area */}
            <div className="media-picker-grid-area">
                {pickerTab === "emoji" && (
                    <div className="emojis-grid">
                        {filteredEmojis.map((emoji, idx) => (
                            <button
                                key={idx}
                                type="button"
                                className="emoji-btn"
                                onClick={() => onSelectEmoji?.(emoji)}
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                )}

                {pickerTab === "gif" && (
                    <div className="gifs-grid">
                        {filteredGifs.length > 0 ? (
                            filteredGifs.map((gif) => (
                                <button
                                    key={gif.id}
                                    type="button"
                                    className="gif-card-btn"
                                    onClick={() => onSelectGif?.(gif.url)}
                                >
                                    <img src={gif.url} alt={gif.title} className="gif-card-img" />
                                    <span className="gif-card-title">{gif.title}</span>
                                </button>
                            ))
                        ) : (
                            <p className="empty-media-msg">No GIFs found</p>
                        )}
                    </div>
                )}

                {pickerTab === "sticker" && (
                    <div className="stickers-grid">
                        {filteredStickers.length > 0 ? (
                            filteredStickers.map((stk) => (
                                <button
                                    key={stk.id}
                                    type="button"
                                    className="sticker-card-btn"
                                    onClick={() => onSelectSticker?.(stk.url)}
                                >
                                    <img src={stk.url} alt={stk.title} className="sticker-card-img" />
                                </button>
                            ))
                        ) : (
                            <p className="empty-media-msg">No Stickers found</p>
                        )}
                    </div>
                )}
            </div>

            {/* Bottom Tab Navigation Bar */}
            <div className="media-picker-bottom-nav">
                <button
                    type="button"
                    className={`nav-mode-btn ${pickerTab === "emoji" ? "active" : ""}`}
                    onClick={() => {
                        setPickerTab("emoji");
                        setSearchTerm("");
                    }}
                >
                    <span>🙂</span>
                </button>
                <button
                    type="button"
                    className={`nav-mode-btn ${pickerTab === "gif" ? "active" : ""}`}
                    onClick={() => {
                        setPickerTab("gif");
                        setSearchTerm("");
                    }}
                >
                    <span>GIF</span>
                </button>
                <button
                    type="button"
                    className={`nav-mode-btn ${pickerTab === "sticker" ? "active" : ""}`}
                    onClick={() => {
                        setPickerTab("sticker");
                        setSearchTerm("");
                    }}
                >
                    <span>🏷️</span>
                </button>
            </div>
        </div>
    );
}

export default MediaPickerPopover;
