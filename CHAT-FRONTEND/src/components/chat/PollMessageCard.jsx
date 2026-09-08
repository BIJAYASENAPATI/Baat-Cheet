import React, { useState } from "react";
import { useSelector } from "react-redux";
import { API_URL } from "../../utils/constants";
import { tokenService } from "../../services/tokenService";
import PollVotesModal from "./PollVotesModal";
import "./PollMessageCard.css";

export default function PollMessageCard({ message }) {
    const { user, accessToken } = useSelector((state) => state.auth || {});
    const currentUserId = user?.phone_number;

    const [showVotesModal, setShowVotesModal] = useState(false);
    const [votingOptionId, setVotingOptionId] = useState(null);

    let pollData;
    try {
        pollData = typeof message.content === "string" ? JSON.parse(message.content) : message.content;
    } catch {
        pollData = null;
    }

    if (!pollData || !Array.isArray(pollData.options)) {
        return (
            <div className="wa-poll-card-fallback">
                <p>Invalid poll message</p>
            </div>
        );
    }

    const { question, options = [], allow_multiple = true } = pollData;

    // Calculate total votes across all options
    const totalVotes = options.reduce((sum, opt) => sum + (opt.voter_ids?.length || 0), 0);
    // Find the option with the maximum votes for highlight badge
    const maxVotes = Math.max(...options.map((opt) => opt.voter_ids?.length || 0), 0);

    const handleVote = async (optionId, e) => {
        e.stopPropagation();
        if (!currentUserId || votingOptionId != null) return;

        setVotingOptionId(optionId);
        try {
            const token = accessToken || tokenService.getAccessToken();
            await fetch(`${API_URL}/api/messages/${message.id}/poll-vote`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: token ? `Bearer ${token}` : "",
                },
                body: JSON.stringify({ option_id: optionId }),
            });
        } catch (err) {
            console.error("Failed to vote:", err);
        } finally {
            setVotingOptionId(null);
        }
    };

    return (
        <div className="wa-poll-card">
            <div className="wa-poll-title-row">
                <h4 className="wa-poll-question">{question}</h4>
                <span className="wa-poll-type-badge">
                    {allow_multiple ? "Select one or more" : "Select one"}
                </span>
            </div>

            <div className="wa-poll-options">
                {options.map((opt) => {
                    const voterCount = opt.voter_ids?.length || 0;
                    const percentage = totalVotes > 0 ? Math.round((voterCount / totalVotes) * 100) : 0;
                    const userVoted = Boolean(currentUserId && opt.voter_ids?.includes(currentUserId));
                    const isLeading = maxVotes > 0 && voterCount === maxVotes;

                    return (
                        <div
                            key={opt.id}
                            className={`wa-poll-option-item ${userVoted ? "voted" : ""}`}
                            onClick={(e) => handleVote(opt.id, e)}
                        >
                            {/* Animated progress bar fill */}
                            <div
                                className={`wa-poll-option-progress ${isLeading ? "leading" : ""}`}
                                style={{ width: `${percentage}%` }}
                            />

                            <div className="wa-poll-option-content">
                                <div className="wa-poll-choice-box">
                                    {allow_multiple ? (
                                        <div className={`wa-poll-checkbox ${userVoted ? "checked" : ""}`}>
                                            {userVoted && (
                                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="20 6 9 17 4 12" />
                                                </svg>
                                            )}
                                        </div>
                                    ) : (
                                        <div className={`wa-poll-radio ${userVoted ? "checked" : ""}`}>
                                            {userVoted && <div className="wa-poll-radio-dot" />}
                                        </div>
                                    )}
                                </div>

                                <span className="wa-poll-option-label">{opt.text}</span>

                                <div className="wa-poll-option-meta">
                                    <span className="wa-poll-vote-count">
                                        {voterCount}
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="wa-poll-footer">
                <button
                    type="button"
                    className="wa-poll-view-votes-btn"
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowVotesModal(true);
                    }}
                >
                    View votes
                </button>
            </div>

            {showVotesModal && (
                <PollVotesModal
                    isOpen={showVotesModal}
                    onClose={() => setShowVotesModal(false)}
                    messageId={message.id}
                />
            )}
        </div>
    );
}
