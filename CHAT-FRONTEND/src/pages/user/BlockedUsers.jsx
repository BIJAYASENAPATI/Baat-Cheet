import { useState } from "react";
import "./BlockedUsers.css";
import { useNavigate } from "react-router-dom";
import {
    useGetBlockedUsersQuery,
    useUnblockUserMutation,
} from "../../api/blockApi";
import { getApiErrorMessage } from "../../utils/errorHelpers";

function BlockedUsers() {
    const navigate = useNavigate();

    const [searchTerm, setSearchTerm] = useState("");
    const [unblockingPhone, setUnblockingPhone] = useState(null);
    const [actionError, setActionError] = useState("");

    const {
        data: blockedList = [],
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useGetBlockedUsersQuery();

    const [unblockUser] = useUnblockUserMutation();

    const handleUnblock = async (blockedPhoneNumber) => {
        if (!blockedPhoneNumber) {
            return;
        }

        try {
            setActionError("");
            setUnblockingPhone(blockedPhoneNumber);
            await unblockUser(blockedPhoneNumber).unwrap();
        } catch (err) {
            setActionError(
                getApiErrorMessage(
                    err,
                    "Failed to unblock user. Please try again."
                )
            );
        } finally {
            setUnblockingPhone(null);
        }
    };

    const handleViewProfile = (phoneNumber) => {
        if (!phoneNumber) {
            return;
        }
        navigate(`/users/${encodeURIComponent(phoneNumber)}`);
    };

    const filteredBlocks = blockedList.filter((record) => {
        const phone = record?.blocked || "";
        const search = searchTerm.trim().toLowerCase();

        if (!search) {
            return true;
        }

        return phone.toLowerCase().includes(search);
    });

    const errorMessage = getApiErrorMessage(
        error,
        "Unable to load blocked users."
    );

    if (isLoading) {
        return (
            <div className="blocked-users-page-container">
                <div className="blocked-users-page-state">
                    <div className="blocked-users-loader" />
                    <p>Loading blocked users...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="blocked-users-page-container">
            {/* Top Header Bar */}
            <div className="blocked-users-header-bar">
                <div className="blocked-users-header-left">
                    <h1 className="blocked-users-title">Blocked Users</h1>
                </div>

                <div className="blocked-users-header-center">
                    <p className="blocked-users-subtitle">
                        Manage people you have blocked from contacting you.
                    </p>
                </div>

                <div className="blocked-users-header-right" />
            </div>

            {/* Main Content Area */}
            <div className="blocked-users-main-content">
                {actionError && (
                    <div className="blocked-users-error-banner" role="alert">
                        ⚠️ {actionError}
                    </div>
                )}

                {blockedList.length > 0 && (
                    <div className="blocked-users-search">
                        <input
                            id="blocked-users-filter-input"
                            name="filterBlocked"
                            type="search"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Filter blocked users by phone number..."
                            className="blocked-users-input"
                            autoComplete="off"
                            aria-label="Filter blocked users"
                        />
                    </div>
                )}

                {!isLoading && isError && (
                    <div className="blocked-users-card-state" role="alert">
                        <h2>Unable to load blocked list</h2>
                        <p>{errorMessage}</p>
                        <button
                            type="button"
                            onClick={() => refetch()}
                            className="blocked-users-primary-button"
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {!isLoading && !isError && blockedList.length === 0 && (
                    <div className="blocked-users-card-state">
                        <div className="blocked-users-empty-icon" aria-hidden="true">
                            🚫
                        </div>
                        <h2>No blocked users</h2>
                        <p>You haven't blocked anyone yet.</p>
                    </div>
                )}

                {!isLoading && !isError && blockedList.length > 0 && filteredBlocks.length === 0 && (
                    <div className="blocked-users-card-state">
                        <h2>No matching users</h2>
                        <p>No blocked users match "{searchTerm.trim()}"</p>
                    </div>
                )}

                {!isLoading && !isError && filteredBlocks.length > 0 && (
                    <div className="blocked-users-list">
                        {filteredBlocks.map((record) => {
                            const phone = record?.blocked;
                            const isUnblocking = unblockingPhone === phone;

                            return (
                                <article key={record.id || phone} className="blocked-user-card">
                                    <div className="blocked-user-avatar">
                                        <span>🚫</span>
                                    </div>

                                    <div className="blocked-user-info">
                                        <h3>{phone}</h3>
                                        <p className="blocked-user-date">
                                            Blocked on {new Date(record.created_at || Date.now()).toLocaleDateString()}
                                        </p>
                                    </div>

                                    <div className="blocked-user-actions">
                                        <button
                                            type="button"
                                            className="blocked-user-secondary-button"
                                            onClick={() => handleViewProfile(phone)}
                                        >
                                            View Profile
                                        </button>

                                        <button
                                            type="button"
                                            className="blocked-user-danger-button"
                                            onClick={() => handleUnblock(phone)}
                                            disabled={isUnblocking}
                                        >
                                            {isUnblocking ? "Unblocking..." : "Unblock"}
                                        </button>
                                    </div>
                                </article>
                            );
                        })}

                        {isFetching && (
                            <p className="blocked-users-refreshing">
                                Updating list...
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default BlockedUsers;
