import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { API_URL } from "../../utils/constants";
import { tokenService } from "../../services/tokenService";
import "./CreatePollModal.css";

export default function PollVotesModal({ isOpen, onClose, messageId }) {
    const { accessToken } = useSelector((state) => state.auth || {});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [votesData, setVotesData] = useState(null);

    useEffect(() => {
        if (!isOpen || !messageId) return;

        let isMounted = true;
        setLoading(true);
        setError("");

        const fetchVotes = async () => {
            try {
                const token = accessToken || tokenService.getAccessToken();
                const res = await fetch(`${API_URL}/api/messages/${messageId}/poll-votes`, {
                    headers: {
                        Authorization: token ? `Bearer ${token}` : "",
                    },
                });

                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    throw new Error(errData.error || "Could not load votes");
                }

                const data = await res.json();
                if (isMounted) {
                    setVotesData(data);
                }
            } catch (err) {
                if (isMounted) {
                    setError(err.message || "Failed to load votes");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchVotes();

        return () => {
            isMounted = false;
        };
    }, [isOpen, messageId]);

    if (!isOpen) return null;

    return (
        <div className="wa-poll-modal-backdrop" onClick={onClose}>
            <div className="wa-poll-modal" onClick={(e) => e.stopPropagation()}>
                <header className="wa-poll-modal-header">
                    <div className="wa-poll-header-title-wrap">
                        <h3>Poll Details</h3>
                    </div>
                    <button
                        type="button"
                        className="wa-poll-close-btn"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </header>

                <div className="wa-poll-modal-body">
                    {loading ? (
                        <div style={{ textAlign: "center", padding: "24px 0", color: "#64748b" }}>
                            Loading votes...
                        </div>
                    ) : error ? (
                        <div className="wa-poll-error-banner">{error}</div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                            <div>
                                <h4 style={{ margin: "0 0 4px 0", fontSize: "16px", color: "#0f172a" }}>
                                    {votesData?.question}
                                </h4>
                                <span style={{ fontSize: "12.5px", color: "#64748b" }}>
                                    {votesData?.allow_multiple ? "Multiple answers allowed" : "Single answer only"} • {votesData?.total_votes || 0} voters
                                </span>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                                {votesData?.options?.map((opt) => (
                                    <div
                                        key={opt.id}
                                        style={{
                                            padding: "12px",
                                            borderRadius: "10px",
                                            background: "#f8fafc",
                                            border: "1px solid #e2e8f0",
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                marginBottom: "8px",
                                            }}
                                        >
                                            <strong style={{ fontSize: "14px", color: "#0f172a" }}>
                                                {opt.text}
                                            </strong>
                                            <span
                                                style={{
                                                    fontSize: "12px",
                                                    fontWeight: 600,
                                                    color: "#00a884",
                                                    background: "#e6f4ea",
                                                    padding: "2px 8px",
                                                    borderRadius: "12px",
                                                }}
                                            >
                                                {opt.vote_count} {opt.vote_count === 1 ? "vote" : "votes"}
                                            </span>
                                        </div>

                                        {opt.voters?.length === 0 ? (
                                            <span style={{ fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>
                                                No votes yet
                                            </span>
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                {opt.voters.map((voter) => (
                                                    <div
                                                        key={voter.phone_number}
                                                        style={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            gap: "10px",
                                                        }}
                                                    >
                                                        {voter.avatar_url ? (
                                                            <img
                                                                src={voter.avatar_url}
                                                                alt=""
                                                                style={{
                                                                    width: "28px",
                                                                    height: "28px",
                                                                    borderRadius: "50%",
                                                                    objectFit: "cover",
                                                                }}
                                                            />
                                                        ) : (
                                                            <div
                                                                style={{
                                                                    width: "28px",
                                                                    height: "28px",
                                                                    borderRadius: "50%",
                                                                    background: "#00a884",
                                                                    color: "#ffffff",
                                                                    fontSize: "12px",
                                                                    fontWeight: 700,
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                }}
                                                            >
                                                                {voter.display_name?.charAt(0).toUpperCase() || "?"}
                                                            </div>
                                                        )}
                                                        <span style={{ fontSize: "13.5px", color: "#0f172a", fontWeight: 500 }}>
                                                            {voter.display_name}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
