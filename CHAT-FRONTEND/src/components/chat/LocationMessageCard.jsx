import { useState, useEffect } from "react";
import "./LocationMessageCard.css";

function formatTimeRemaining(expiresAt) {
    const diff = new Date(expiresAt) - Date.now();
    if (diff <= 0) return null;
    const totalSecs = Math.floor(diff / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
}

// Vector Red Pin SVG
const VectorMapPin = () => (
    <div className="loc-vector-pin-wrapper">
        <svg width="34" height="46" viewBox="0 0 384 512" className="loc-vector-pin-svg">
            <filter id="pinShadow" x="-20%" y="-10%" width="140%" height="130%">
                <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#000000" floodOpacity="0.35"/>
            </filter>
            <path
                filter="url(#pinShadow)"
                fill="url(#redPinGrad)"
                d="M172.268 501.67C26.97 291.031 0 269.413 0 192 0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67a24 24 0 0 1-37.464 0z"
            />
            <circle cx="192" cy="192" r="72" fill="#FFFFFF"/>
            <circle cx="192" cy="192" r="40" fill="#E53935"/>
            <defs>
                <linearGradient id="redPinGrad" x1="192" y1="0" x2="192" y2="512" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FF4D4D"/>
                    <stop offset="1" stopColor="#D32F2F"/>
                </linearGradient>
            </defs>
        </svg>
    </div>
);

// Live Radar Beacon SVG Marker
const LiveRadarBeacon = () => (
    <div className="loc-live-beacon-wrapper">
        <div className="loc-beacon-ring r1" />
        <div className="loc-beacon-ring r2" />
        <div className="loc-beacon-ring r3" />
        <div className="loc-beacon-core">
            <span className="loc-beacon-inner-dot" />
        </div>
    </div>
);

function LocationMessageCard({ message, isOwn, liveUpdate, onStopLiveLocation }) {
    const [timeRemaining, setTimeRemaining] = useState(null);

    let locationData = null;
    try {
        const raw = message?.content;
        if (raw && typeof raw === "string" && (raw.startsWith('{"type":"location"') || raw.startsWith('{"type":"live_location"'))) {
            locationData = JSON.parse(raw);
        }
    } catch {
        locationData = null;
    }

    const isLive = locationData?.type === "live_location" || message?.location_label === "Live location";

    // Merge live updates from socket and model columns
    const lat = liveUpdate?.lat ?? message?.location_latitude ?? locationData?.lat;
    const lng = liveUpdate?.lng ?? message?.location_longitude ?? locationData?.lng;
    const address = liveUpdate?.address || message?.location_address || locationData?.address || "";
    const label = message?.location_label || locationData?.label || (isLive ? "Live Location" : "Current Location");
    const accuracy = message?.location_accuracy ?? locationData?.accuracy ?? null;
    const expiresAt = liveUpdate?.expires_at || locationData?.expires_at;
    const isExpired = isLive && expiresAt && new Date(expiresAt) <= new Date();
    const isStopped = isLive && liveUpdate?.stopped;

    const isLiveActive = isLive && !isExpired && !isStopped;

    if (lat == null || lng == null) return null;

    const numLat = Number(lat);
    const numLng = Number(lng);

    // Countdown timer for live location
    useEffect(() => {
        if (!isLiveActive || !expiresAt) return;
        const update = () => {
            const t = formatTimeRemaining(expiresAt);
            setTimeRemaining(t || "Ended");
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [isLiveActive, expiresAt]);

    // Tight street-level bbox (0.0015° ≈ 165 m) gives zoom ~17 view
    const DELTA = 0.0015;
    const mapThumbnailUrl =
        `https://www.openstreetmap.org/export/embed.html?bbox=${numLng - DELTA},${numLat - DELTA},${numLng + DELTA},${numLat + DELTA}&layer=mapnik&marker=${numLat},${numLng}`;

    const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${numLat},${numLng}`;

    // Use lat+lng as iframe key so it force-reloads when live position changes
    const mapKey = `${numLat.toFixed(6)},${numLng.toFixed(6)}`;

    return (
        <div className={`loc-card ${isOwn ? "own" : "other"} ${isLive ? "live" : "static"}`}>
            {/* Live badge header */}
            {isLive && (
                <div className={`loc-card-badge ${isLiveActive ? "active" : "ended"}`}>
                    {isLiveActive ? (
                        <>
                            <span className="loc-badge-live-pulse" />
                            <span className="loc-badge-label">LIVE LOCATION</span>
                            <span className="loc-badge-timer">{timeRemaining || "..."}</span>
                        </>
                    ) : (
                        <>
                            <svg className="loc-ended-icon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                            </svg>
                            <span>Live location ended</span>
                        </>
                    )}
                </div>
            )}

            {/* Map preview area */}
            <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="loc-card-map-anchor"
                title="Click to open in Maps"
                onClick={(e) => {
                    e.stopPropagation();
                }}
            >
                <div className="loc-card-map-wrapper">
                    <iframe
                        key={mapKey}
                        title={isLive ? "Live location map" : "Location map"}
                        src={mapThumbnailUrl}
                        className="loc-card-map-iframe"
                        scrolling="no"
                        frameBorder={0}
                        loading="lazy"
                    />
                    <div className="loc-card-pin-layer">
                        {isLiveActive ? <LiveRadarBeacon /> : <VectorMapPin />}
                    </div>
                    <div className="loc-map-glass-badge">
                        <span>Open Map ↗</span>
                    </div>
                </div>
            </a>

            {/* Address & Info Body */}
            <div className="loc-card-body">
                <div className="loc-card-info-row">
                    <div className={`loc-type-icon-bubble ${isLive ? (isLiveActive ? "live-active" : "live-ended") : "static"}`}>
                        {isLive ? (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="2" fill="currentColor"/>
                                <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.83a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>
                            </svg>
                        ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                            </svg>
                        )}
                    </div>
                    <div className="loc-card-text-col">
                        <span className="loc-card-title">
                            {label || (isLive ? (isLiveActive ? "Live Location" : "Location (ended)") : "Current Location")}
                        </span>
                        {address ? (
                            <p className="loc-card-address" title={address}>{address}</p>
                        ) : (
                            <p className="loc-card-address empty">Shared Location</p>
                        )}
                        {accuracy != null && (
                            <span className="loc-card-accuracy">
                                Accurate to {Math.round(accuracy)}m
                            </span>
                        )}
                    </div>
                </div>

                {isLiveActive && isOwn && (
                    <div className="loc-card-action-bar">
                        <button
                            type="button"
                            className="loc-stop-sharing-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                onStopLiveLocation?.(message.id);
                            }}
                        >
                            Stop sharing
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default LocationMessageCard;