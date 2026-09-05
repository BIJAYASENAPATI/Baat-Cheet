import { useState, useEffect, useRef, useCallback } from "react";
import "./LocationShareModal.css";

const LIVE_DURATIONS = [
    { label: "15 minutes", seconds: 900 },
    { label: "1 hour", seconds: 3600 },
    { label: "2 hours", seconds: 7200 },
    { label: "8 hours", seconds: 28800 },
];

function LocationShareModal({ onClose, onSendLocation, onShareLiveLocation }) {
    const [step, setStep] = useState("choice"); // "choice" | "loading" | "preview" | "live-choice" | "live-loading"
    const [coords, setCoords] = useState(null);
    const [address, setAddress] = useState("");
    const [error, setError] = useState("");
    const [selectedDuration, setSelectedDuration] = useState(3600);
    const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);

    const watchIdRef = useRef(null);

    const reverseGeocode = useCallback(async (lat, lng) => {
        setIsReverseGeocoding(true);
        try {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
                { headers: { "Accept-Language": "en" } }
            );
            const data = await res.json();
            const addr = data?.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            setAddress(addr);
        } catch {
            setAddress(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        } finally {
            setIsReverseGeocoding(false);
        }
    }, []);

    const getCurrentLocation = useCallback(() => {
        setStep("loading");
        setError("");

        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your browser.");
            setStep("choice");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                setCoords({ lat: latitude, lng: longitude });
                await reverseGeocode(latitude, longitude);
                setStep("preview");
            },
            (err) => {
                if (err.code === 1) {
                    setError("Location permission denied. Please allow location access in your browser settings.");
                } else {
                    setError("Unable to get your location. Please try again.");
                }
                setStep("choice");
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }, [reverseGeocode]);

    const handleSendCurrentLocation = useCallback(() => {
        if (!coords) return;
        onSendLocation({ lat: coords.lat, lng: coords.lng, address });
        onClose();
    }, [coords, address, onSendLocation, onClose]);

    const handleStartLiveLocation = useCallback(() => {
        setStep("live-loading");
        setError("");

        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your browser.");
            setStep("live-choice");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                let addr = address;
                if (!addr) {
                    try {
                        const res = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
                            { headers: { "Accept-Language": "en" } }
                        );
                        const data = await res.json();
                        addr = data?.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                    } catch {
                        addr = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                    }
                }
                onShareLiveLocation({
                    lat: latitude,
                    lng: longitude,
                    address: addr,
                    duration_seconds: selectedDuration,
                });
                onClose();
            },
            (err) => {
                if (err.code === 1) {
                    setError("Location permission denied. Please allow location access in your browser settings.");
                } else {
                    setError("Unable to get your location. Please try again.");
                }
                setStep("live-choice");
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }, [address, selectedDuration, onShareLiveLocation, onClose]);

    // Cleanup watch on unmount
    useEffect(() => {
        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, []);

    const mapThumbnailUrl = coords
        ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lng - 0.0015},${coords.lat - 0.0015},${coords.lng + 0.0015},${coords.lat + 0.0015}&layer=mapnik&marker=${coords.lat},${coords.lng}`
        : null;

    const googleMapsUrl = coords
        ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
        : null;

    return (
        <div className="loc-modal-backdrop" onClick={onClose}>
            <div className="loc-modal-card" onClick={(e) => e.stopPropagation()}>
                {/* Mobile Sheet Handle */}
                <div className="loc-modal-sheet-handle" />

                {/* Header */}
                <div className="loc-modal-header">
                    {(step === "preview" || step === "live-choice" || step === "live-loading") && (
                        <button
                            type="button"
                            className="loc-back-btn"
                            onClick={() => setStep("choice")}
                            aria-label="Go back"
                        >
                            ←
                        </button>
                    )}
                    <h2 className="loc-modal-title">
                        {step === "choice" && "Location"}
                        {step === "loading" && "Getting location..."}
                        {step === "preview" && "Send Location"}
                        {step === "live-choice" && "Share Live Location"}
                        {step === "live-loading" && "Starting live location..."}
                    </h2>
                    <button
                        type="button"
                        className="loc-close-btn"
                        onClick={onClose}
                        aria-label="Close location modal"
                    >
                        ✕
                    </button>
                </div>

                {/* Body */}
                <div className="loc-modal-body">

                    {/* Error */}
                    {error && (
                        <div className="loc-error-banner" role="alert">
                            <span className="loc-error-icon">⚠️</span>
                            <span>{error}</span>
                        </div>
                    )}

                    {/* STEP: choice */}
                    {step === "choice" && (
                        <div className="loc-choice-list">
                            <button
                                type="button"
                                className="loc-choice-item"
                                onClick={() => { setStep("live-choice"); setError(""); }}
                            >
                                <div className="loc-choice-icon live">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
                                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                                    </svg>
                                    <span className="loc-live-pulse" />
                                </div>
                                <div className="loc-choice-text">
                                    <strong>Share live location</strong>
                                    <span>Share your real-time location for a duration</span>
                                </div>
                                <span className="loc-choice-arrow">›</span>
                            </button>

                            <button
                                type="button"
                                className="loc-choice-item"
                                onClick={getCurrentLocation}
                            >
                                <div className="loc-choice-icon current">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
                                        <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
                                    </svg>
                                </div>
                                <div className="loc-choice-text">
                                    <strong>Send your current location</strong>
                                    <span>Share a one-time snapshot of your location</span>
                                </div>
                                <span className="loc-choice-arrow">›</span>
                            </button>
                        </div>
                    )}

                    {/* STEP: loading */}
                    {(step === "loading" || step === "live-loading") && (
                        <div className="loc-loading-state">
                            <div className="loc-spinner" />
                            <p className="loc-loading-text">
                                {step === "live-loading" ? "Preparing live location..." : "Fetching your location..."}
                            </p>
                            <p className="loc-loading-sub">Allow location access if prompted</p>
                        </div>
                    )}

                    {/* STEP: preview (one-time location) */}
                    {step === "preview" && coords && (
                        <div className="loc-preview-wrapper">
                            <div className="loc-map-embed-container">
                                <iframe
                                    title="Location Map"
                                    src={mapThumbnailUrl}
                                    className="loc-map-iframe"
                                    scrolling="no"
                                    frameBorder={0}
                                    loading="lazy"
                                />
                                <div className="loc-map-pin-overlay">
                                    <svg width="34" height="46" viewBox="0 0 384 512">
                                        <filter id="modalPinShadow" x="-20%" y="-10%" width="140%" height="130%">
                                            <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#000000" floodOpacity="0.35"/>
                                        </filter>
                                        <path
                                            filter="url(#modalPinShadow)"
                                            fill="url(#modalRedPinGrad)"
                                            d="M172.268 501.67C26.97 291.031 0 269.413 0 192 0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67a24 24 0 0 1-37.464 0z"
                                        />
                                        <circle cx="192" cy="192" r="72" fill="#FFFFFF"/>
                                        <circle cx="192" cy="192" r="40" fill="#E53935"/>
                                        <defs>
                                            <linearGradient id="modalRedPinGrad" x1="192" y1="0" x2="192" y2="512" gradientUnits="userSpaceOnUse">
                                                <stop stopColor="#FF4D4D"/>
                                                <stop offset="1" stopColor="#D32F2F"/>
                                            </linearGradient>
                                        </defs>
                                    </svg>
                                </div>
                            </div>
                            <div className="loc-address-row">
                                {isReverseGeocoding ? (
                                    <span className="loc-address-loading">Resolving address...</span>
                                ) : (
                                    <p className="loc-address-text" title={address}>{address}</p>
                                )}
                            </div>
                            <div className="loc-coords-row">
                                <span className="loc-coord-badge">
                                    {coords.lat.toFixed(6)}°N, {coords.lng.toFixed(6)}°E
                                </span>
                                {googleMapsUrl && (
                                    <a
                                        href={googleMapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="loc-open-maps-link"
                                    >
                                        Open in Maps ↗
                                    </a>
                                )}
                            </div>
                        </div>
                    )}

                    {/* STEP: live-choice (duration picker) */}
                    {step === "live-choice" && (
                        <div className="loc-live-choice-wrapper">
                            <div className="loc-live-info-card">
                                <div className="loc-live-icon-large">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="36" height="36">
                                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                                    </svg>
                                    <div className="loc-live-rings">
                                        <span className="ring ring-1" />
                                        <span className="ring ring-2" />
                                        <span className="ring ring-3" />
                                    </div>
                                </div>
                                <p className="loc-live-description">
                                    Your live location will be visible to the other person for the selected duration.
                                    It updates every few seconds.
                                </p>
                            </div>

                            <p className="loc-duration-label">Share for:</p>
                            <div className="loc-duration-grid">
                                {LIVE_DURATIONS.map((d) => (
                                    <button
                                        key={d.seconds}
                                        type="button"
                                        className={`loc-duration-btn ${selectedDuration === d.seconds ? "active" : ""}`}
                                        onClick={() => setSelectedDuration(d.seconds)}
                                    >
                                        {d.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="loc-modal-footer">
                    {step === "preview" && (
                        <button
                            type="button"
                            className="loc-send-btn"
                            onClick={handleSendCurrentLocation}
                        >
                            <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                            </svg>
                            Send Location
                        </button>
                    )}

                    {step === "live-choice" && (
                        <button
                            type="button"
                            className="loc-send-btn live"
                            onClick={handleStartLiveLocation}
                        >
                            <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                            </svg>
                            Share Live Location
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export default LocationShareModal;
