import { useState } from "react";
import "./FriendRequests.css";
import { useNavigate } from "react-router-dom";
import {
    useGetFriendRequestsQuery,
    useAcceptFriendRequestMutation,
    useRejectFriendRequestMutation,
    useDeleteFriendRequestMutation,
} from "../../api/friendRequestApi";
import { getApiErrorMessage } from "../../utils/errorHelpers";
import FriendRequestCard from "../../components/friends/FriendRequestCard";

function FriendRequests() {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("incoming");
    const [activeAction, setActiveAction] = useState(null);
    const [actionError, setActionError] = useState("");

    const {
        data: incomingRequests,
        isLoading: incomingLoading,
        isFetching: incomingFetching,
        isError: incomingIsError,
        error: incomingError,
        refetch: refetchIncoming,
    } = useGetFriendRequestsQuery(
        {
            type: "incoming",
            status: "pending",
        },
        {
            refetchOnMountOrArgChange: true,
        }
    );

    const {
        data: outgoingRequests,
        isLoading: outgoingLoading,
        isFetching: outgoingFetching,
        isError: outgoingIsError,
        error: outgoingError,
        refetch: refetchOutgoing,
    } = useGetFriendRequestsQuery(
        {
            type: "outgoing",
            status: "pending",
        },
        {
            refetchOnMountOrArgChange: true,
        }
    );

    const [acceptFriendRequest] = useAcceptFriendRequestMutation();
    const [rejectFriendRequest] = useRejectFriendRequestMutation();
    const [deleteFriendRequest] = useDeleteFriendRequestMutation();

    const incoming = Array.isArray(incomingRequests) ? incomingRequests : [];
    const outgoing = Array.isArray(outgoingRequests) ? outgoingRequests : [];

    const isIncomingTab = activeTab === "incoming";
    const requests = isIncomingTab ? incoming : outgoing;
    const isLoading = isIncomingTab ? incomingLoading : outgoingLoading;
    const isFetching = isIncomingTab ? incomingFetching : outgoingFetching;
    const isError = isIncomingTab ? incomingIsError : outgoingIsError;
    const error = isIncomingTab ? incomingError : outgoingError;

    const errorMessage = getApiErrorMessage(
        error,
        "Unable to load friend requests."
    );

    const handleViewProfile = (user, fallbackPhone) => {
        const phoneNumber = user?.phone_number || fallbackPhone;
        if (!phoneNumber) return;
        navigate(`/users/${encodeURIComponent(phoneNumber)}`);
    };

    const handleAccept = async (request) => {
        if (!request?.id) return;
        try {
            setActionError("");
            setActiveAction({ type: "accept", requestId: request.id });
            await acceptFriendRequest(request.id).unwrap();
        } catch (error) {
            setActionError(
                getApiErrorMessage(error, "Unable to accept the friend request.")
            );
        } finally {
            setActiveAction(null);
        }
    };

    const handleReject = async (request) => {
        if (!request?.id) return;
        try {
            setActionError("");
            setActiveAction({ type: "reject", requestId: request.id });
            await rejectFriendRequest(request.id).unwrap();
        } catch (error) {
            setActionError(
                getApiErrorMessage(error, "Unable to reject the friend request.")
            );
        } finally {
            setActiveAction(null);
        }
    };

    const handleCancel = async (request) => {
        if (!request?.id) return;
        try {
            setActionError("");
            setActiveAction({ type: "cancel", requestId: request.id });
            await deleteFriendRequest(request.id).unwrap();
        } catch (error) {
            setActionError(
                getApiErrorMessage(error, "Unable to cancel the friend request.")
            );
        } finally {
            setActiveAction(null);
        }
    };

    if (isLoading) {
        return (
            <div className="friend-requests-page-container">
                <div className="friend-requests-page-state">
                    <div className="friend-requests-loader" />
                    <p>Loading friend requests...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="friend-requests-page-container">
            {/* Top Header Bar */}
            <div className="friend-requests-header-bar">
                {/* Left: Title */}
                <div className="friend-requests-header-left">
                    <h1 className="friend-requests-title">Friend Requests</h1>
                </div>

                {/* Center: Subtitle */}
                <div className="friend-requests-header-center">
                    <p className="friend-requests-subtitle">
                        Manage incoming and outgoing friend requests.
                    </p>
                </div>

                {/* Right: Refresh Button */}
                <div className="friend-requests-header-right">
                    <button
                        type="button"
                        onClick={() => {
                            refetchIncoming();
                            refetchOutgoing();
                        }}
                        className="friend-requests-refresh-btn"
                        disabled={isFetching}
                    >
                        {isFetching ? "Refreshing..." : "🔄 Refresh"}
                    </button>
                </div>
            </div>

            {/* Filter Tabs Bar */}
            <div
                className="friend-requests-filters-bar"
                role="tablist"
                aria-label="Friend request type"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={isIncomingTab}
                    className={
                        isIncomingTab
                            ? "friend-request-tab active"
                            : "friend-request-tab"
                    }
                    onClick={() => {
                        setActionError("");
                        setActiveTab("incoming");
                    }}
                >
                    Incoming
                    {incoming.length > 0 && (
                        <span className="friend-request-count">
                            {incoming.length}
                        </span>
                    )}
                </button>

                <button
                    type="button"
                    role="tab"
                    aria-selected={!isIncomingTab}
                    className={
                        !isIncomingTab
                            ? "friend-request-tab active"
                            : "friend-request-tab"
                    }
                    onClick={() => {
                        setActionError("");
                        setActiveTab("outgoing");
                    }}
                >
                    Outgoing
                    {outgoing.length > 0 && (
                        <span className="friend-request-count">
                            {outgoing.length}
                        </span>
                    )}
                </button>
            </div>

            {/* Main Content Scroll Area */}
            <div className="friend-requests-main-content">
                {actionError && (
                    <div className="friend-request-error-message" role="alert">
                        ⚠️ {actionError}
                    </div>
                )}

                {!isLoading && isError && (
                    <div className="friend-request-card-state" role="alert">
                        <h2>Unable to load requests</h2>
                        <p>{errorMessage}</p>
                        <button
                            type="button"
                            onClick={() => {
                                refetchIncoming();
                                refetchOutgoing();
                            }}
                            className="friend-request-primary-button"
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {!isLoading && !isError && requests.length === 0 && (
                    <div className="friend-request-card-state">
                        <h2>
                            {isIncomingTab
                                ? "No incoming requests"
                                : "No outgoing requests"}
                        </h2>
                        <p>
                            {isIncomingTab
                                ? "You don't have any pending friend requests."
                                : "You haven't sent any pending friend requests."}
                        </p>

                        {isIncomingTab && outgoing.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setActiveTab("outgoing")}
                                className="friend-request-primary-button accept-btn"
                                style={{ marginTop: "14px" }}
                            >
                                View Outgoing Requests ({outgoing.length})
                            </button>
                        )}

                        {!isIncomingTab && incoming.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setActiveTab("incoming")}
                                className="friend-request-primary-button accept-btn"
                                style={{ marginTop: "14px" }}
                            >
                                View Incoming Requests ({incoming.length})
                            </button>
                        )}
                    </div>
                )}

                {!isLoading && !isError && requests.length > 0 && (
                    <div className="friend-request-list">
                        {requests.map((request) => (
                            <FriendRequestCard
                                key={request.id}
                                request={request}
                                type={activeTab}
                                activeAction={activeAction}
                                onViewProfile={handleViewProfile}
                                onAccept={handleAccept}
                                onReject={handleReject}
                                onCancel={handleCancel}
                            />
                        ))}
                    </div>
                )}

                {isFetching && !isLoading && (
                    <p className="friend-request-refreshing">
                        Updating requests...
                    </p>
                )}
            </div>
        </div>
    );
}

export default FriendRequests;
