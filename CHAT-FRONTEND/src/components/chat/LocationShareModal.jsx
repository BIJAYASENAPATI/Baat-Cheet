import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { API_URL } from "../../utils/constants";
import "./LocationShareModal.css";

const LIVE_DURATIONS = [
    { label: "15 minutes", seconds: 900 },
    { label: "1 hour", seconds: 3600 },
    { label: "2 hours", seconds: 7200 },
    { label: "8 hours", seconds: 28800 },
];

const DEFAULT_COORDS = { lat: 20.2085, lng: 85.7335 }; // Janla, Odisha (exact Google Maps spot)

const CORRIDOR_LANDMARKS = [
    { id: "lm-kalinga-vihar", name: "Kalinga Vihar", address: "Kalinga Vihar, Patrapada, Bhubaneswar, Odisha 751019", lat: 20.2380, lng: 85.7680, type: "residential", aliases: ["kalinga vihar", "kalinga nagar", "kalinga vihar bhubaneswar", "k7", "k5", "k4"] },
    { id: "lm-patrapada", name: "Patrapada", address: "Patrapada, Bhubaneswar, Khordha, Odisha 751019", lat: 20.2390, lng: 85.7720, type: "locality", aliases: ["patrapada", "patrapada bhubaneswar", "patrapada chhak", "sijua"] },
    { id: "lm-jatni-gate", name: "Jatni Gate", address: "Jatni Gate, Jatni Road / NH-16 Junction, Odisha 752050", lat: 20.1980, lng: 85.7260, type: "junction", aliases: ["jatni", "jatani", "jatani gate", "jatni chhak", "jatani chhak"] },
    { id: "lm-janla", name: "Janla", address: "Janla, Khordha district, Odisha 752054, India", lat: 20.2085, lng: 85.7335, type: "locality", aliases: ["janla", "janala", "janla market", "janla chhak"] },
    { id: "lm-janla-med", name: "Janla Medical", address: "Janla Medical Lane 4, Janla, Khordha, Odisha 752054", lat: 20.2092, lng: 85.7342, type: "hospital", aliases: ["janla medical", "janla hospital", "janala medical", "medical"] },
    { id: "lm-bhuasuni", name: "Maa Bata Bhuasuni Temple", address: "Maa Bata Bhuasuni Temple, Ogalapada, Janla, Odisha 752054", lat: 20.2052, lng: 85.7328, type: "place_of_worship", aliases: ["bhuasuni", "bata bhuasuni", "ogalapada temple", "mandir", "temple"] },
    { id: "lm-ogalapada", name: "Ogalapada", address: "Ogalapada, Janla, Khordha, Odisha 752054", lat: 20.2045, lng: 85.7315, type: "sublocality", aliases: ["ogalapada", "ogalapada village"] },
    { id: "lm-tamando", name: "Tamando", address: "Tamando, Bhubaneswar, Khordha, Odisha 752054", lat: 20.2200, lng: 85.7550, type: "locality", aliases: ["tamando", "tamando chhak", "tamando police station"] },
    { id: "lm-gangapada", name: "Gangapada", address: "Gangapada, NH-16, Khordha, Odisha 752054", lat: 20.1940, lng: 85.7180, type: "sublocality", aliases: ["gangapada", "gangapada toll"] },
    { id: "lm-pitapalli", name: "Pitapalli", address: "Pitapalli Toll / Junction, NH-16, Odisha 752054", lat: 20.1850, lng: 85.7050, type: "junction", aliases: ["pitapalli", "pitapalli toll"] },
    { id: "lm-cv-raman", name: "CV Raman Global University", address: "CV Raman Global University, Mahura, Janla, Bhubaneswar, Odisha 752054", lat: 20.2320, lng: 85.7480, type: "university", aliases: ["cv raman", "cvrgu", "cv raman university", "mahura"] },
    { id: "lm-gita", name: "GITA Autonomous College", address: "GITA Autonomous College, Madanpur, Janla, Odisha 752054", lat: 20.2240, lng: 85.7380, type: "college", aliases: ["gita", "gita college", "madanpur"] },
    { id: "lm-one-world", name: "One World By Metro & AcreRise", address: "One World By Metro & AcreRise, Janla, Odisha 752054", lat: 20.2180, lng: 85.7390, type: "housing", aliases: ["one world", "metro world", "acrerise"] },
    { id: "lm-info-valley", name: "Info Valley Road", address: "Info Valley Road, Khordha, Odisha 752054", lat: 20.2120, lng: 85.7050, type: "road", aliases: ["info valley", "infovalley", "tcs", "infosys"] },
    { id: "lm-aiims", name: "AIIMS Bhubaneswar", address: "AIIMS Bhubaneswar, Sijua, Patrapada, Bhubaneswar, Odisha 752019", lat: 20.2345, lng: 85.7760, type: "hospital", aliases: ["aiims", "aiims hospital", "patrapada", "sijua"] },
    { id: "lm-khandagiri", name: "Khandagiri Caves", address: "Khandagiri Caves, Bhubaneswar, Odisha 751030", lat: 20.2600, lng: 85.7870, type: "tourist_attraction", aliases: ["khandagiri", "udayagiri", "khandagiri caves"] },
    { id: "lm-jaydev-vihar", name: "Jaydev Vihar", address: "Jaydev Vihar, Bhubaneswar, Odisha 751013", lat: 20.2980, lng: 85.8180, type: "locality", aliases: ["jaydev vihar", "jayadev vihar", "pal heights"] },
    { id: "lm-nayapalli", name: "Nayapalli", address: "Nayapalli, Bhubaneswar, Odisha 751012", lat: 20.2950, lng: 85.8150, type: "locality", aliases: ["nayapalli", "irc village"] },
    { id: "lm-saheed-nagar", name: "Saheed Nagar", address: "Saheed Nagar, Bhubaneswar, Odisha 751007", lat: 20.2890, lng: 85.8450, type: "locality", aliases: ["saheed nagar", "sahid nagar"] },
    { id: "lm-patia", name: "Patia / Infocity", address: "Patia, Infocity, KIIT, Bhubaneswar, Odisha 751024", lat: 20.3540, lng: 85.8180, type: "locality", aliases: ["patia", "infocity", "kiit", "dlf"] },
    { id: "lm-bbsr-station", name: "Bhubaneswar Railway Station", address: "Master Canteen, Bhubaneswar, Odisha 751001", lat: 20.2657, lng: 85.8427, type: "transit_station", aliases: ["bhubaneswar railway station", "bbsr station", "master canteen"] },
    { id: "lm-bbsr", name: "Bhubaneswar", address: "Bhubaneswar, Odisha, India", lat: 20.2961, lng: 85.8245, type: "city", aliases: ["bhubaneswar", "bbsr", "smart city"] },
    { id: "lm-cuttack", name: "Cuttack", address: "Cuttack, Odisha, India", lat: 20.4625, lng: 85.8828, type: "city", aliases: ["cuttack", "ctc"] },
    { id: "lm-puri", name: "Puri", address: "Puri, Odisha, India", lat: 19.8135, lng: 85.8312, type: "city", aliases: ["puri", "jagannath puri", "puri beach"] },
];

function LocationShareModal({ onClose, onSendLocation, onShareLiveLocation }) {
    const accessToken = useSelector((state) => state.auth?.accessToken);
    const [step, setStep] = useState("preview"); // "preview" | "loading" | "live-choice" | "live-loading"
    const [coords, setCoords] = useState(null); // Device GPS: { lat, lng }
    const [pinCoords, setPinCoords] = useState(null); // Selected pin location: { lat, lng }
    const [selectedPlace, setSelectedPlace] = useState(null);
    const [address, setAddress] = useState("");
    const [label, setLabel] = useState("");
    const [landmark, setLandmark] = useState("");
    const [cityState, setCityState] = useState("");
    const [accuracy, setAccuracy] = useState(null);
    const [nearbyPlaces, setNearbyPlaces] = useState([]);
    const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [isDraggingMap, setIsDraggingMap] = useState(false);
    const [error, setError] = useState("");
    const [selectedDuration, setSelectedDuration] = useState(3600);
    const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearching, setIsSearching] = useState(false);
    const [searchSuggestions, setSearchSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
    const [mapLayerType, setMapLayerType] = useState("streets"); // "streets" | "satellite" | "osm"

    const mapContainerRef = useRef(null);
    const searchContainerRef = useRef(null);
    const leafletMapRef = useRef(null);
    const tileLayerRef = useRef(null);
    const accuracyCircleRef = useRef(null);
    const blueDotMarkerRef = useRef(null);
    const watchIdRef = useRef(null);
    const debounceTimerRef = useRef(null);
    const searchDebounceRef = useRef(null);

    const fetchNearbyPlaces = useCallback(async (lat, lng) => {
        setIsLoadingPlaces(true);
        try {
            const headers = { "Content-Type": "application/json" };
            if (accessToken) {
                headers["Authorization"] = `Bearer ${accessToken}`;
            }
            const res = await fetch(`${API_URL}/api/location/nearby-places?lat=${lat}&lng=${lng}&radius=1500`, {
                headers,
            });
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data)) {
                    setNearbyPlaces(data);
                }
            }
        } catch (err) {
            console.warn("Failed to fetch nearby places:", err.message);
        } finally {
            setIsLoadingPlaces(false);
        }
    }, [accessToken]);

    const reverseGeocode = useCallback(async (lat, lng) => {
        setIsReverseGeocoding(true);
        try {
            // 1. Try Backend reverse-geocode endpoint
            const headers = { "Content-Type": "application/json" };
            if (accessToken) {
                headers["Authorization"] = `Bearer ${accessToken}`;
            }

            const res = await fetch(`${API_URL}/api/location/reverse-geocode?lat=${lat}&lng=${lng}`, {
                headers,
            });

            if (res.ok) {
                const data = await res.json();
                if (data && data.address) {
                    const primaryLabel = data.label || data.address.split(",")[0] || "Selected location";
                    const fullAddress = data.address;
                    setLabel(primaryLabel);
                    setLandmark(data.landmark || primaryLabel);
                    setCityState([data.city, data.state].filter(Boolean).join(", "));
                    setAddress(fullAddress);
                    return;
                }
            }
            throw new Error("Backend geocoding fallback");
        } catch {
            // 2. Client-side Photon Fallback
            try {
                const photonRes = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`);
                if (photonRes.ok) {
                    const pData = await photonRes.json();
                    const feat = pData.features?.[0];
                    if (feat?.properties) {
                        const p = feat.properties;
                        const primaryLabel = p.name || p.street || p.district || p.locality || p.city || "Selected location";
                        const fullAddress = [
                            p.name !== p.street ? p.name : null,
                            p.street || p.road,
                            p.district || p.locality,
                            p.city || p.county,
                            p.state,
                            p.postcode,
                        ].filter(Boolean).join(", ") || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

                        setLabel(primaryLabel);
                        setLandmark(p.name || primaryLabel);
                        setCityState([p.city || p.county, p.state].filter(Boolean).join(", "));
                        setAddress(fullAddress);
                        return;
                    }
                }
            } catch (pErr) {
                console.warn("Photon client fallback note:", pErr.message);
            }

            // 3. Client-side BigDataCloud Fallback (100% Free)
            try {
                const bdcRes = await fetch(
                    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
                );
                if (bdcRes.ok) {
                    const bdc = await bdcRes.json();
                    const adminList = bdc.localityInfo?.administrative || [];
                    const specificArea = adminList[adminList.length - 1]?.name || bdc.locality || bdc.city;
                    const district = adminList.find(a => a.order === 10)?.name || bdc.principalSubdivision;

                    const primaryLabel = specificArea || bdc.locality || bdc.city || "Selected location";
                    const fullAddress = [
                        specificArea,
                        bdc.locality !== specificArea ? bdc.locality : null,
                        district,
                        bdc.principalSubdivision,
                    ].filter(Boolean).join(", ") || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

                    setLabel(primaryLabel);
                    setLandmark(specificArea);
                    setCityState([bdc.city || bdc.locality, bdc.principalSubdivision].filter(Boolean).join(", "));
                    setAddress(fullAddress);
                    return;
                }
            } catch {
                setLabel("Selected location");
                setLandmark("");
                setCityState("");
                setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
            }
        } finally {
            setIsReverseGeocoding(false);
        }
    }, [accessToken]);

    // Handle map movement by user (drag to select exact location)
    const onMapPositionChanged = useCallback((lat, lng) => {
        setPinCoords({ lat, lng });
        setSelectedPlace(null);

        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = setTimeout(() => {
            reverseGeocode(lat, lng);
            fetchNearbyPlaces(lat, lng);
        }, 250);
    }, [reverseGeocode, fetchNearbyPlaces]);

    // Map Tile Layer Configurations (High-Performance Real-Time Map with Zero Watermark)
    const TILE_LAYERS = {
        streets: {
            url: "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
            maxZoom: 20,
            subdomains: ["mt0", "mt1", "mt2", "mt3"],
            attribution: '&copy; Google Maps',
        },
        satellite: {
            url: "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
            maxZoom: 20,
            subdomains: ["mt0", "mt1", "mt2", "mt3"],
            attribution: '&copy; Google Maps Hybrid Satellite',
        },
        osm: {
            url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            maxZoom: 19,
            subdomains: ["a", "b", "c"],
            attribution: '&copy; OpenStreetMap contributors',
        },
    };

    const toggleFullscreen = () => {
        setIsFullscreen((prev) => {
            const next = !prev;
            setTimeout(() => {
                if (leafletMapRef.current) {
                    leafletMapRef.current.invalidateSize({ animate: true });
                }
            }, 250);
            return next;
        });
    };

    const toggleMapLayer = () => {
        setMapLayerType((prev) => {
            const next = prev === "streets" ? "satellite" : prev === "satellite" ? "osm" : "streets";
            if (leafletMapRef.current && tileLayerRef.current) {
                try {
                    leafletMapRef.current.removeLayer(tileLayerRef.current);
                } catch {}
                const cfg = TILE_LAYERS[next];
                const newLayer = L.tileLayer(cfg.url, {
                    maxZoom: cfg.maxZoom,
                    subdomains: cfg.subdomains,
                    attribution: cfg.attribution,
                }).addTo(leafletMapRef.current);
                tileLayerRef.current = newLayer;
            }
            return next;
        });
    };

    const handleZoomIn = () => {
        leafletMapRef.current?.zoomIn();
    };

    const handleZoomOut = () => {
        leafletMapRef.current?.zoomOut();
    };

    // Initialize Leaflet Map
    useEffect(() => {
        if (step !== "preview" || !mapContainerRef.current) return;

        if (!leafletMapRef.current) {
            const initialLat = pinCoords?.lat || coords?.lat || 20.2185;
            const initialLng = pinCoords?.lng || coords?.lng || 85.7485;

            const map = L.map(mapContainerRef.current, {
                center: [initialLat, initialLng],
                zoom: 16,
                zoomControl: false,
                attributionControl: false,
            });

            // Modern, high-performance real-time share map tiles
            const cfg = TILE_LAYERS.streets;
            const tileLayer = L.tileLayer(cfg.url, {
                maxZoom: cfg.maxZoom,
                subdomains: cfg.subdomains,
                attribution: cfg.attribution,
            }).addTo(map);
            tileLayerRef.current = tileLayer;

            // Add Blue Dot at initial location if available
            if (coords || pinCoords) {
                const dotLat = coords?.lat || pinCoords?.lat || initialLat;
                const dotLng = coords?.lng || pinCoords?.lng || initialLng;
                const blueDotIcon = L.divIcon({
                    className: "loc-gmaps-blue-dot-marker",
                    html: '<div class="loc-blue-dot-beam"></div><div class="loc-blue-dot-glow"></div><div class="loc-blue-dot-core"></div>',
                    iconSize: [30, 30],
                    iconAnchor: [15, 15],
                });
                blueDotMarkerRef.current = L.marker([dotLat, dotLng], { icon: blueDotIcon }).addTo(map);
            }

            map.on("movestart", () => {
                setIsDraggingMap(true);
            });

            map.on("moveend", () => {
                setIsDraggingMap(false);
                const center = map.getCenter();
                onMapPositionChanged(center.lat, center.lng);
            });

            leafletMapRef.current = map;

            if (coords || pinCoords) {
                reverseGeocode(initialLat, initialLng);
                fetchNearbyPlaces(initialLat, initialLng);
            }
        }

        return () => {
            if (leafletMapRef.current) {
                leafletMapRef.current.remove();
                leafletMapRef.current = null;
                tileLayerRef.current = null;
                blueDotMarkerRef.current = null;
            }
        };
    }, [step, onMapPositionChanged, reverseGeocode, fetchNearbyPlaces]);

    const coordsRef = useRef(null);
    coordsRef.current = coords;

    // High accuracy GPS detection
    const getCurrentLocation = useCallback((isManualClick = false) => {
        setIsLocating(true);
        setError("");

        if (!navigator.geolocation) {
            setIsLocating(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude, accuracy: posAccuracy } = position.coords;
                const newCoords = { lat: latitude, lng: longitude };
                setCoords(newCoords);
                setPinCoords(newCoords);
                setSelectedPlace(null);
                setAccuracy(posAccuracy ? Math.round(posAccuracy) : 10);

                // Smoothly fly map to exact user GPS location and place the red pin right there
                if (leafletMapRef.current) {
                    leafletMapRef.current.flyTo([latitude, longitude], 17, {
                        animate: true,
                        duration: 0.8,
                    });

                    // Update Google Maps Blue Dot
                    if (!blueDotMarkerRef.current) {
                        const blueDotIcon = L.divIcon({
                            className: "loc-gmaps-blue-dot-marker",
                            html: '<div class="loc-blue-dot-beam"></div><div class="loc-blue-dot-glow"></div><div class="loc-blue-dot-core"></div>',
                            iconSize: [30, 30],
                            iconAnchor: [15, 15],
                        });
                        blueDotMarkerRef.current = L.marker([latitude, longitude], { icon: blueDotIcon }).addTo(leafletMapRef.current);
                    } else {
                        blueDotMarkerRef.current.setLatLng([latitude, longitude]);
                    }

                    // Update accuracy circle
                    if (accuracyCircleRef.current) {
                        accuracyCircleRef.current.remove();
                    }
                    if (posAccuracy && posAccuracy < 1000) {
                        accuracyCircleRef.current = L.circle([latitude, longitude], {
                            radius: posAccuracy,
                            color: "#1a73e8",
                            fillColor: "#1a73e8",
                            fillOpacity: 0.08,
                            weight: 1,
                        }).addTo(leafletMapRef.current);
                    }
                }

                await Promise.all([
                    reverseGeocode(latitude, longitude),
                    fetchNearbyPlaces(latitude, longitude),
                ]);
                setIsLocating(false);
            },
            () => {
                setIsLocating(false);
                if (isManualClick && coordsRef.current && leafletMapRef.current) {
                    const c = coordsRef.current;
                    leafletMapRef.current.flyTo([c.lat, c.lng], 17, { animate: true, duration: 0.8 });
                    setPinCoords({ lat: c.lat, lng: c.lng });
                    reverseGeocode(c.lat, c.lng);
                }
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
    }, [reverseGeocode, fetchNearbyPlaces]);

    // Initial GPS lock on mount - runs once
    useEffect(() => {
        getCurrentLocation(false);

        // Continuous satellite watcher for phones & high-precision devices
        if (navigator.geolocation) {
            watchIdRef.current = navigator.geolocation.watchPosition(
                (pos) => {
                    const { latitude, longitude, accuracy: acc } = pos.coords;
                    setCoords({ lat: latitude, lng: longitude });
                    if (acc) setAccuracy(Math.round(acc));

                    if (leafletMapRef.current && blueDotMarkerRef.current) {
                        blueDotMarkerRef.current.setLatLng([latitude, longitude]);
                    }
                },
                () => {},
                { enableHighAccuracy: true, timeout: 20000, maximumAge: 3000 }
            );
        }

        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
        };
    }, [getCurrentLocation]);

    // Close search dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, []);

    // Live search query handler with Backend Search API and instant local corridor matching
    const handleSearchInputChange = (e) => {
        const query = e.target.value;
        setSearchQuery(query);
        setActiveSuggestionIdx(-1);

        if (!query.trim()) {
            setSearchSuggestions([]);
            setShowSuggestions(false);
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
            return;
        }

        const qLower = query.toLowerCase().trim();
        const qTokens = qLower.split(/[\s,+/]+/).filter((t) => t.length >= 2);

        // 1. Instant local corridor & alias matches (works for lowercase, uppercase, and mixed words)
        const localMatches = CORRIDOR_LANDMARKS.filter((lm) => {
            const lmNameLower = lm.name.toLowerCase();
            const lmAddrLower = lm.address.toLowerCase();

            return (
                lmNameLower.includes(qLower) ||
                lmAddrLower.includes(qLower) ||
                lm.aliases?.some((alias) => qLower.includes(alias) || alias.includes(qLower)) ||
                (qTokens.length > 0 && qTokens.every((t) =>
                    lmNameLower.includes(t) ||
                    lmAddrLower.includes(t) ||
                    lm.aliases?.some((alias) => alias.includes(t))
                )) ||
                (qTokens.length >= 2 && qTokens.filter((t) =>
                    lmNameLower.includes(t) ||
                    lmAddrLower.includes(t) ||
                    lm.aliases?.some((alias) => alias.includes(t))
                ).length >= 2)
            );
        }).map((lm) => ({
            id: lm.id,
            name: lm.name,
            address: lm.address,
            lat: lm.lat,
            lng: lm.lng,
            type: lm.type,
            source: "google_verified",
        }));

        setSearchSuggestions(localMatches);
        setShowSuggestions(true);

        // 2. Debounced multi-source search (Google Maps Places JS + Backend Location Search API)
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(async () => {
            setIsSearching(true);
            try {
                const currentLat = pinCoords?.lat || coords?.lat || DEFAULT_COORDS.lat;
                const currentLng = pinCoords?.lng || coords?.lng || DEFAULT_COORDS.lng;
                const remoteResults = [];
                const seenCoords = new Set(localMatches.map((m) => `${m.lat.toFixed(3)},${m.lng.toFixed(3)}`));

                // A. Fetch Location Search API (searches Google Places when billed, Corridor landmarks, and OSM without console errors)
                try {
                    const headers = { "Content-Type": "application/json" };
                    if (accessToken) {
                        headers["Authorization"] = `Bearer ${accessToken}`;
                    }
                    const res = await fetch(
                        `${API_URL}/api/location/search?query=${encodeURIComponent(query)}&lat=${currentLat}&lng=${currentLng}`,
                        { headers }
                    );
                    if (res.ok) {
                        const data = await res.json();
                        if (Array.isArray(data)) {
                            data.forEach((item) => {
                                const key = `${item.lat?.toFixed(3)},${item.lng?.toFixed(3)}`;
                                if (!seenCoords.has(key)) {
                                    seenCoords.add(key);
                                    remoteResults.push(item);
                                }
                            });
                        }
                    }
                } catch {}

                // B. Client-side Nominatim Search Fallback (Fast, Reliable, Zero Console Errors)
                if (remoteResults.length === 0) {
                    try {
                        const nomRes = await fetch(
                            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=8&addressdetails=1`,
                            { headers: { "Accept-Language": "en" } }
                        );
                        if (nomRes.ok) {
                            const nomData = await nomRes.json();
                            if (Array.isArray(nomData)) {
                                nomData.forEach((item, idx) => {
                                    const nLat = parseFloat(item.lat);
                                    const nLng = parseFloat(item.lon);
                                    if (!isNaN(nLat) && !isNaN(nLng)) {
                                        const key = `${nLat.toFixed(3)},${nLng.toFixed(3)}`;
                                        if (!seenCoords.has(key)) {
                                            seenCoords.add(key);
                                            remoteResults.push({
                                                id: `nom-${idx}-${nLat}-${nLng}`,
                                                name: item.display_name?.split(",")?.[0] || query,
                                                address: item.display_name,
                                                lat: nLat,
                                                lng: nLng,
                                                type: item.type || "place",
                                                source: "osm",
                                            });
                                        }
                                    }
                                });
                            }
                        }
                    } catch {}
                }

                // Merge with local matches
                const merged = [...localMatches];
                remoteResults.forEach((r) => {
                    const exists = merged.some(
                        (m) => m.name.toLowerCase() === r.name.toLowerCase() || (m.lat && r.lat && Math.abs(m.lat - r.lat) < 0.001 && Math.abs(m.lng - r.lng) < 0.001)
                    );
                    if (!exists) {
                        merged.push(r);
                    }
                });

                setSearchSuggestions(merged);
                setShowSuggestions(merged.length > 0);
            } catch (err) {
                console.warn("Place search note:", err.message);
            } finally {
                setIsSearching(false);
            }
        }, 250);
    };

    // User selects a place suggestion
    const handleSelectSuggestion = async (place) => {
        setSearchQuery(place.name);
        setShowSuggestions(false);
        setActiveSuggestionIdx(-1);

        let targetLat = place.lat;
        let targetLng = place.lng;

        // If place only has Google placeId, resolve coordinates via Google Geocoder
        if ((targetLat == null || targetLng == null) && place.placeId && window.google?.maps?.Geocoder) {
            try {
                const geocoder = new window.google.maps.Geocoder();
                const geoResult = await new Promise((resolve) => {
                    geocoder.geocode({ placeId: place.placeId }, (results, status) => {
                        if (status === "OK" && results?.[0]) {
                            resolve(results[0]);
                        } else {
                            resolve(null);
                        }
                    });
                });

                if (geoResult?.geometry?.location) {
                    targetLat = geoResult.geometry.location.lat();
                    targetLng = geoResult.geometry.location.lng();
                }
            } catch {}
        }

        if (targetLat != null && targetLng != null) {
            setPinCoords({ lat: targetLat, lng: targetLng });
            setSelectedPlace(null);

            // Fly map smoothly to the selected place
            if (leafletMapRef.current) {
                leafletMapRef.current.flyTo([targetLat, targetLng], 17, { animate: true, duration: 0.8 });
            }

            // Update address, landmark, and nearby POIs for the selected spot
            reverseGeocode(targetLat, targetLng);
            fetchNearbyPlaces(targetLat, targetLng);
        }
    };

    // Keyboard navigation in search dropdown
    const handleSearchKeyDown = (e) => {
        if (!showSuggestions || searchSuggestions.length === 0) {
            if (e.key === "Enter") {
                e.preventDefault();
                handleSearchSubmit();
            }
            return;
        }

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveSuggestionIdx((prev) => (prev < searchSuggestions.length - 1 ? prev + 1 : 0));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveSuggestionIdx((prev) => (prev > 0 ? prev - 1 : searchSuggestions.length - 1));
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (activeSuggestionIdx >= 0 && activeSuggestionIdx < searchSuggestions.length) {
                handleSelectSuggestion(searchSuggestions[activeSuggestionIdx]);
            } else if (searchSuggestions.length > 0) {
                handleSelectSuggestion(searchSuggestions[0]);
            }
        } else if (e.key === "Escape") {
            setShowSuggestions(false);
            setActiveSuggestionIdx(-1);
        }
    };

    // Form submit fallback
    const handleSearchSubmit = (e) => {
        e?.preventDefault();
        if (searchSuggestions.length > 0) {
            handleSelectSuggestion(searchSuggestions[0]);
        }
    };

    const handleClearSearch = () => {
        setSearchQuery("");
        setSearchSuggestions([]);
        setShowSuggestions(false);
        setActiveSuggestionIdx(-1);
    };

    const handleSelectCurrentLocation = () => {
        if (coords) {
            setPinCoords(coords);
            setSelectedPlace(null);
            if (leafletMapRef.current) {
                leafletMapRef.current.flyTo([coords.lat, coords.lng], 17, { animate: true, duration: 0.8 });
            }
            reverseGeocode(coords.lat, coords.lng);
            fetchNearbyPlaces(coords.lat, coords.lng);
        } else {
            getCurrentLocation(true);
        }
    };

    const handleOpenInGoogleMaps = () => {
        const targetLat = selectedPlace ? selectedPlace.lat : (pinCoords?.lat || coords?.lat);
        const targetLng = selectedPlace ? selectedPlace.lng : (pinCoords?.lng || coords?.lng);
        if (targetLat && targetLng) {
            window.open(`https://www.google.com/maps/search/?api=1&query=${targetLat},${targetLng}`, "_blank");
        }
    };

    const handleSelectNearbyPlace = (place) => {
        setSelectedPlace(place);
        setPinCoords({ lat: place.lat, lng: place.lng });
        if (leafletMapRef.current) {
            leafletMapRef.current.flyTo([place.lat, place.lng], 17, { animate: true, duration: 0.8 });
        }
    };

    const handleSendSelectedLocation = useCallback(() => {
        const targetCoords = selectedPlace ? { lat: selectedPlace.lat, lng: selectedPlace.lng } : (pinCoords || coords);
        if (!targetCoords) return;

        if (selectedPlace) {
            onSendLocation({
                lat: selectedPlace.lat,
                lng: selectedPlace.lng,
                address: selectedPlace.address || address,
                label: selectedPlace.name || label,
                accuracy: selectedPlace.distance_meters || accuracy || 10,
            });
            onClose();
            return;
        }

        onSendLocation({
            lat: targetCoords.lat,
            lng: targetCoords.lng,
            address: address || `${targetCoords.lat.toFixed(5)}, ${targetCoords.lng.toFixed(5)}`,
            label: label || "Selected location",
            accuracy: accuracy || 10,
        });
        onClose();
    }, [selectedPlace, pinCoords, coords, address, label, accuracy, onSendLocation, onClose]);

    const handleStartLiveLocation = useCallback(() => {
        setStep("live-loading");
        setError("");

        if (!navigator.geolocation) {
            if (coords || pinCoords) {
                const target = coords || pinCoords;
                onShareLiveLocation({
                    lat: target.lat,
                    lng: target.lng,
                    address: address || `${target.lat.toFixed(5)}, ${target.lng.toFixed(5)}`,
                    label: label || "Live location",
                    accuracy: 10,
                    duration_seconds: selectedDuration,
                });
                onClose();
            }
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude, accuracy: posAccuracy } = position.coords;
                let addr = address;
                let lbl = label;
                if (!addr) {
                    try {
                        const res = await fetch(`${API_URL}/api/location/reverse-geocode?lat=${latitude}&lng=${longitude}`, {
                            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
                        });
                        const data = await res.json();
                        lbl = data?.label || "Live location";
                        addr = data?.address || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
                    } catch {
                        lbl = "Live location";
                        addr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
                    }
                }
                onShareLiveLocation({
                    lat: latitude,
                    lng: longitude,
                    address: addr,
                    label: lbl || "Live location",
                    accuracy: posAccuracy ? Math.round(posAccuracy) : 10,
                    duration_seconds: selectedDuration,
                });
                onClose();
            },
            () => {
                const fallbackCoords = coords || pinCoords || { lat: 20.2185, lng: 85.7485 };
                onShareLiveLocation({
                    lat: fallbackCoords.lat,
                    lng: fallbackCoords.lng,
                    address: address || `${fallbackCoords.lat.toFixed(5)}, ${fallbackCoords.lng.toFixed(5)}`,
                    label: label || "Live location",
                    accuracy: 10,
                    duration_seconds: selectedDuration,
                });
                onClose();
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 3000 }
        );
    }, [address, label, selectedDuration, onShareLiveLocation, onClose, accessToken, coords, pinCoords]);

    // Cleanup watch on unmount
    useEffect(() => {
        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
        }
        };
    }, []);

    return createPortal(
        <div className={`loc-modal-backdrop ${isFullscreen ? "is-fullscreen" : ""}`} onClick={onClose}>
            <div className={`loc-modal-card ${isFullscreen ? "is-fullscreen" : ""}`} onClick={(e) => e.stopPropagation()}>
                {/* Mobile Sheet Handle */}
                <div className="loc-modal-sheet-handle" />

                {/* Header */}
                <div className={`loc-modal-header ${isFullscreen ? "is-fullscreen" : ""}`}>
                    {step === "live-choice" ? (
                        <button
                            type="button"
                            className="loc-header-nav-btn"
                            onClick={() => setStep("preview")}
                            aria-label="Go back"
                        >
                            <span className="loc-nav-arrow">←</span>
                            <span className="loc-nav-label">Back</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="loc-header-nav-btn"
                            onClick={onClose}
                            aria-label="Close"
                        >
                            <span className="loc-nav-arrow">←</span>
                            {isFullscreen && <span className="loc-nav-label">Back to Chat</span>}
                        </button>
                    )}

                    <div className="loc-modal-title-wrapper">
                        <h2 className="loc-modal-title">
                            {step === "preview" && (isFullscreen ? "📍 Share Live Location" : "Send location")}
                            {step === "loading" && "Finding location..."}
                            {step === "live-choice" && "Share Live Location"}
                            {step === "live-loading" && "Starting live location..."}
                        </h2>
                    </div>

                    <div className="loc-header-actions">
                        {step === "preview" && (
                            <button
                                type="button"
                                className={`loc-header-action-btn loc-fullscreen-header-btn ${isFullscreen ? "active" : ""}`}
                                onClick={toggleFullscreen}
                                title={isFullscreen ? "Exit Fullscreen (Normal View)" : "Fullscreen Map"}
                                aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
                            >
                                {isFullscreen ? "🗗 Normal" : "⛶"}
                            </button>
                        )}
                        <button
                            type="button"
                            className="loc-close-btn"
                            onClick={onClose}
                            aria-label="Close location modal"
                        >
                            ✕
                        </button>
                    </div>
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

                    {/* Loading State for live location */}
                    {step === "live-loading" && (
                        <div className="loc-loading-state">
                            <div className="loc-spinner" />
                            <p className="loc-loading-text">Preparing live location...</p>
                            <p className="loc-loading-sub">Make sure location permissions are enabled</p>
                        </div>
                    )}

                    {/* STEP: preview (Interactive Map & WhatsApp Style Place Selection) */}
                    {step === "preview" && (
                        <div className={`loc-preview-wrapper ${isFullscreen ? "is-fullscreen" : ""}`}>
                            {/* Quick Search Bar with Live Autocomplete Dropdown */}
                            <div className="loc-search-box-container" ref={searchContainerRef}>
                                <form className="loc-search-bar" onSubmit={handleSearchSubmit}>
                                    <svg className="loc-search-icon" viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                                        <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                                    </svg>
                                    <input
                                        id="location-search-input"
                                        name="locationSearch"
                                        type="text"
                                        className="loc-search-input"
                                        placeholder="Search area, landmark or lane..."
                                        value={searchQuery}
                                        onChange={handleSearchInputChange}
                                        onFocus={() => searchQuery.trim() && setShowSuggestions(true)}
                                        onKeyDown={handleSearchKeyDown}
                                        autoComplete="off"
                                    />
                                    {isSearching ? (
                                        <div className="loc-search-spinner" />
                                    ) : (
                                        searchQuery && (
                                            <button
                                                type="button"
                                                className="loc-search-clear"
                                                onClick={handleClearSearch}
                                                aria-label="Clear search"
                                            >
                                                ✕
                                            </button>
                                        )
                                    )}
                                </form>

                                {/* Floating Google Maps Style Search Results Dropdown */}
                                {showSuggestions && searchSuggestions.length > 0 && (
                                    <div className="loc-search-suggestions-dropdown">
                                        <div className="loc-search-suggestions-header">
                                            <span>Matching Places</span>
                                            <span className="loc-sugg-count">{searchSuggestions.length} found</span>
                                        </div>
                                        <div className="loc-search-suggestions-list">
                                            {searchSuggestions.map((item, idx) => (
                                                <button
                                                    key={item.id || `sugg-${idx}`}
                                                    type="button"
                                                    className={`loc-search-suggestion-item ${activeSuggestionIdx === idx ? "active" : ""}`}
                                                    onClick={() => handleSelectSuggestion(item)}
                                                >
                                                    <div className="loc-sugg-icon-box">
                                                        {item.type === "hospital" && "🏥"}
                                                        {item.type === "university" || item.type === "college" ? "🎓" : null}
                                                        {item.type === "place_of_worship" && "🛕"}
                                                        {item.type === "transit_station" && "🚉"}
                                                        {item.type === "junction" && "🚦"}
                                                        {!["hospital", "university", "college", "place_of_worship", "transit_station", "junction"].includes(item.type) && (
                                                            <svg viewBox="0 0 24 24" width="16" height="16" fill="#e53e3e">
                                                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                                                            </svg>
                                                        )}
                                                    </div>
                                                    <div className="loc-sugg-text">
                                                        <span className="loc-sugg-title">{item.name}</span>
                                                        <span className="loc-sugg-address">{item.address}</span>
                                                    </div>
                                                    {item.source === "google_verified" && (
                                                        <span className="loc-sugg-badge">Fast Match</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* INTERACTIVE LEAFLET MAP VIEW */}
                            <div className={`loc-map-embed-container ${isFullscreen ? "is-fullscreen" : ""}`}>
                                <div ref={mapContainerRef} className="loc-leaflet-map-view" />

                                {/* FLOATING STATUS PILL */}
                                <div className="loc-map-status-pill">
                                    <span className="loc-status-dot pulse" />
                                    <span>{accuracy ? `Live GPS Active • ±${accuracy}m` : "Drag map to adjust pin spot"}</span>
                                </div>

                                {/* CENTER PIN WITH ELEVATION SHADOW */}
                                <div className={`loc-map-pin-overlay ${isDraggingMap ? "dragging" : ""}`}>
                                    <div className="loc-pin-glyph">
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
                                    <div className="loc-pin-shadow-spot" />
                                </div>

                                {/* FLOATING REAL-TIME MAP ACTION CONTROLS */}
                                <div className="loc-map-floating-controls">
                                    <button
                                        type="button"
                                        className="loc-float-fab loc-fullscreen-fab"
                                        onClick={toggleFullscreen}
                                        title={isFullscreen ? "Exit Fullscreen" : "View Fullscreen Map"}
                                        aria-label="Toggle Fullscreen"
                                    >
                                        {isFullscreen ? "🗗" : "⛶"}
                                    </button>

                                    <button
                                        type="button"
                                        className={`loc-float-fab loc-layer-fab ${mapLayerType}`}
                                        onClick={toggleMapLayer}
                                        title={
                                            mapLayerType === "streets"
                                                ? "Switch to Satellite / Earth View"
                                                : mapLayerType === "satellite"
                                                ? "Switch to OpenStreetMap View"
                                                : "Switch to Google Streets View"
                                        }
                                        aria-label="Toggle Map Layer"
                                    >
                                        {mapLayerType === "streets" ? "🛰️" : mapLayerType === "satellite" ? "🗺️" : "🏙️"}
                                    </button>

                                    <div className="loc-zoom-group">
                                        <button
                                            type="button"
                                            className="loc-float-fab loc-zoom-btn"
                                            onClick={handleZoomIn}
                                            title="Zoom In"
                                            aria-label="Zoom In"
                                        >
                                            +
                                        </button>
                                        <button
                                            type="button"
                                            className="loc-float-fab loc-zoom-btn"
                                            onClick={handleZoomOut}
                                            title="Zoom Out"
                                            aria-label="Zoom Out"
                                        >
                                            −
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        className="loc-google-maps-btn loc-float-fab"
                                        onClick={handleOpenInGoogleMaps}
                                        title="Open in Google Maps / Directions"
                                        aria-label="Open in Google Maps"
                                    >
                                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
                                        </svg>
                                    </button>

                                    <button
                                        type="button"
                                        className={`loc-my-location-fab loc-float-fab ${isLocating ? "locating" : ""}`}
                                        onClick={handleSelectCurrentLocation}
                                        title="Recenter on My Live Location"
                                        aria-label="My Live Location"
                                    >
                                        {isLocating ? (
                                            <div className="loc-locating-spinner" />
                                        ) : (
                                            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                                <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
                                            </svg>
                                        )}
                                    </button>
                                </div>

                                {/* DRAG MAP HINT */}
                                <div className="loc-map-drag-hint">
                                    <span>Drag map to adjust exact spot</span>
                                </div>
                            </div>

                            {/* PLACES SCROLLABLE LIST & ACTION PANEL */}
                            <div className={`loc-preview-details-panel ${isFullscreen ? "is-fullscreen" : ""} ${isPanelCollapsed ? "is-collapsed" : ""}`}>
                                {isFullscreen && (
                                    <div className="loc-fullscreen-panel-header" onClick={() => setIsPanelCollapsed((prev) => !prev)}>
                                        <div className="loc-fullscreen-panel-title">
                                            <span>📍 {selectedPlace ? selectedPlace.name : (label || "Selected Location")}</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="loc-panel-collapse-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsPanelCollapsed((prev) => !prev);
                                            }}
                                            title={isPanelCollapsed ? "Expand Details" : "Minimize Details"}
                                        >
                                            {isPanelCollapsed ? "▲ Expand" : "▼ Minimize"}
                                        </button>
                                    </div>
                                )}

                                {!isPanelCollapsed && (
                                    <>
                                        <div className="loc-places-container">
                                            {/* GOOGLE MAPS LOCAL VIBE BANNER */}
                                            <div className="loc-vibe-header">
                                                <span className="loc-vibe-title">Local vibe</span>
                                                <div className="loc-vibe-badge">
                                                    <span className="loc-vibe-weather">☀️ 31°</span>
                                                    <span className="loc-vibe-naqi">🟢 Good</span>
                                                </div>
                                            </div>

                                            {/* CURRENT / PINNED LOCATION CARD */}
                                            <div
                                                className={`loc-place-item current ${selectedPlace === null ? "selected" : ""}`}
                                                onClick={handleSelectCurrentLocation}
                                                role="button"
                                                tabIndex={0}
                                            >
                                                <div className="loc-place-item-icon current">
                                                    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                                                        <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
                                                    </svg>
                                                </div>
                                                <div className="loc-place-item-details">
                                                    <strong className="loc-place-item-name">
                                                        {selectedPlace
                                                            ? selectedPlace.name
                                                            : (label && label !== "Selected location" && label !== "Your current location"
                                                                ? label
                                                                : (address ? address.split(",")[0] : "Janla"))}
                                                    </strong>
                                                    <span className="loc-place-item-sub">
                                                        {isReverseGeocoding ? "Resolving address..." : (address || (pinCoords ? `${pinCoords.lat.toFixed(5)}, ${pinCoords.lng.toFixed(5)}` : "Janla, Khordha, Odisha"))}
                                                    </span>
                                                    <span className="loc-place-item-accuracy">
                                                        {pinCoords && coords && (pinCoords.lat !== coords.lat || pinCoords.lng !== coords.lng)
                                                            ? "📍 Exact Pinned Spot"
                                                            : `📍 Current Location (Accurate to ${accuracy || 10} m)`}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* NEARBY PLACES LIST */}
                                            <div className="loc-nearby-heading-row">
                                                <span className="loc-nearby-heading">NEARBY PLACES</span>
                                                {isLoadingPlaces && <span className="loc-places-loading-indicator">Finding places...</span>}
                                            </div>

                                            <div className="loc-nearby-list">
                                                {nearbyPlaces.length > 0 ? (
                                                    nearbyPlaces.map((place) => {
                                                        let iconEmoji = "📍";
                                                        if (place.category === "hospital") iconEmoji = "🏥";
                                                        else if (place.category === "temple") iconEmoji = "🛕";
                                                        else if (place.category === "university" || place.category === "college") iconEmoji = "🎓";
                                                        else if (place.category === "junction") iconEmoji = "🏛️";
                                                        else if (place.category === "residential") iconEmoji = "🏢";

                                                        return (
                                                            <div
                                                                key={place.id}
                                                                className={`loc-place-item ${selectedPlace?.id === place.id ? "selected" : ""}`}
                                                                onClick={() => handleSelectNearbyPlace(place)}
                                                                role="button"
                                                                tabIndex={0}
                                                            >
                                                                <div className="loc-place-item-icon emoji-icon">
                                                                    <span>{iconEmoji}</span>
                                                                </div>
                                                                <div className="loc-place-item-details">
                                                                    <strong className="loc-place-item-name">{place.name}</strong>
                                                                    <span className="loc-place-item-sub">
                                                                        {place.distance_meters != null && `${place.distance_meters} m • `}
                                                                        {place.address}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        );
                                                    })
                                                ) : (
                                                    !isLoadingPlaces && (
                                                        <p className="loc-no-places-msg">Drag the map or search above to find nearby landmarks.</p>
                                                    )
                                                )}
                                            </div>
                                        </div>

                                        {/* BOTTOM FIXED ACTION BAR */}
                                        <div className="loc-action-bar">
                                            <button
                                                type="button"
                                                className="loc-send-btn main-send"
                                                onClick={handleSendSelectedLocation}
                                                disabled={!coords && !pinCoords && !selectedPlace}
                                            >
                                                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                                                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                                                </svg>
                                                {selectedPlace
                                                    ? `Send "${selectedPlace.name}"`
                                                    : (pinCoords && coords && (pinCoords.lat !== coords.lat || pinCoords.lng !== coords.lng)
                                                        ? "Send selected location"
                                                        : "Send current location")}
                                            </button>

                                            <button
                                                type="button"
                                                className="loc-switch-live-btn"
                                                onClick={() => setStep("live-choice")}
                                            >
                                                <span className="loc-live-dot" />
                                                <span>Share live location instead</span>
                                                <span className="loc-arrow">›</span>
                                            </button>
                                        </div>
                                    </>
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
                                    Your live location will update continuously for other participants for the selected duration.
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
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}

export default LocationShareModal;
