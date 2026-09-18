import { useState, useMemo } from "react";
import { useGetAdminUsersQuery, useSearchAdminUsersQuery } from "../../api/userApi";
import AccountStatusBadge from "../../components/admin/AccountStatusBadge";
import RoleBadge from "../../components/admin/RoleBadge";
import UserModerationPanel from "../../components/admin/UserModerationPanel";

function Moderation() {
    const [selectedUser, setSelectedUser] = useState(null);
    const [searchInput, setSearchInput] = useState("");

    const searchTerm = searchInput.trim();

    const {
        data: users = [],
        isLoading: usersLoading,
    } = useGetAdminUsersQuery({ limit: 50, offset: 0 });

    const {
        data: searchResults = [],
        isLoading: searchLoading,
    } = useSearchAdminUsersQuery(searchTerm, { skip: !searchTerm });

    const visibleUsers = useMemo(() => {
        if (!searchTerm) return Array.isArray(users) ? users : [];
        if (searchLoading && Array.isArray(users) && users.length > 0) {
            const term = searchTerm.toLowerCase();
            const localMatches = users.filter((u) => {
                const name = (u.display_name || "").toLowerCase();
                const phone = (u.phone_number || "").toLowerCase();
                const email = (u.email || "").toLowerCase();
                return name.includes(term) || phone.includes(term) || email.includes(term);
            });
            if (localMatches.length > 0) return localMatches;
        }
        return Array.isArray(searchResults) ? searchResults : [];
    }, [searchTerm, searchResults, users, searchLoading]);

    const restrictedUsers = users.filter((u) => u.account_status === "SUSPENDED" || u.account_status === "BANNED");

    return (
        <div className="admin-page-wrapper">
            {/* Header Title Section */}
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">Account Moderation Management</h1>
                    <p className="admin-page-desc">
                        Issue warnings, manage account suspensions, permanent bans, and restore access.
                    </p>
                </div>
                <div className="admin-header-actions">
                    <span className="badge secondary">Total Users: {users.length}</span>
                    <span className="badge danger">Restricted: {restrictedUsers.length}</span>
                </div>
            </div>

            {/* Main Responsive Grid Layout */}
            <div className="admin-moderation-grid">
                {/* Left: User Search & Selection */}
                <div className="admin-card moderation-user-card">
                    <div className="admin-card-header">
                        <h3>Select User to Moderate</h3>
                        <span className="admin-card-badge">{visibleUsers.length} Users</span>
                    </div>

                    <div className="admin-card-body">
                        {/* Search Input Bar */}
                        <div className="moderation-search-box">
                            <span className="search-icon">🔍</span>
                            <input
                                id="moderation-user-search"
                                name="moderationUserSearch"
                                type="text"
                                className="moderation-search-input"
                                placeholder="Search user by name or phone..."
                                value={searchInput}
                                autoComplete="off"
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    className="search-clear-btn"
                                    onClick={() => setSearchInput("")}
                                    title="Clear search"
                                    aria-label="Clear search"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        {/* User List */}
                        {searchLoading && visibleUsers.length === 0 ? (
                            <div className="moderation-loading-state">
                                <div className="spinner-sm"></div>
                                <p>Searching users...</p>
                            </div>
                        ) : visibleUsers.length === 0 ? (
                            <div className="admin-empty-state">
                                <span>🔍</span>
                                <p>No matching users found.</p>
                            </div>
                        ) : (
                            <div className="moderation-user-list">
                                {visibleUsers.map((u) => {
                                    const isSelected = selectedUser?.phone_number === u.phone_number;
                                    return (
                                        <div
                                            key={u.phone_number}
                                            className={`moderation-user-item ${isSelected ? "selected" : ""}`}
                                            onClick={() => setSelectedUser(u)}
                                        >
                                            <div className="user-avatar-circle">
                                                {u.avatar_url ? (
                                                    <img src={u.avatar_url} alt={u.display_name} />
                                                ) : (
                                                    u.display_name?.charAt(0)?.toUpperCase() || "U"
                                                )}
                                            </div>
                                            <div className="user-mini-details">
                                                <strong className="user-name">{u.display_name}</strong>
                                                <span className="user-phone">{u.phone_number}</span>
                                            </div>
                                            <div className="user-mini-badges">
                                                <RoleBadge role={u.system_role} />
                                                <AccountStatusBadge status={u.account_status} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Moderation Actions & Restricted Users Panel */}
                <div className="admin-card moderation-action-card">
                    <div className="admin-card-header">
                        <h3>
                            {selectedUser ? `Moderating: ${selectedUser.display_name}` : "Control Center"}
                        </h3>
                        {selectedUser && (
                            <button
                                type="button"
                                className="admin-btn secondary sm"
                                onClick={() => setSelectedUser(null)}
                            >
                                Deselect
                            </button>
                        )}
                    </div>
                    <div className="admin-card-body">
                        {selectedUser ? (
                            <div className="selected-user-detail-box">
                                <div className="selected-user-header">
                                    <div className="user-avatar-circle lg">
                                        {selectedUser.avatar_url ? (
                                            <img src={selectedUser.avatar_url} alt={selectedUser.display_name} />
                                        ) : (
                                            selectedUser.display_name?.charAt(0)?.toUpperCase() || "U"
                                        )}
                                    </div>
                                    <div className="selected-user-info">
                                        <h4>{selectedUser.display_name}</h4>
                                        <p>{selectedUser.phone_number}</p>
                                        <div className="selected-user-badges">
                                            <RoleBadge role={selectedUser.system_role} />
                                            <AccountStatusBadge status={selectedUser.account_status} />
                                        </div>
                                    </div>
                                </div>

                                <UserModerationPanel user={selectedUser} onActionComplete={() => setSelectedUser(null)} />
                            </div>
                        ) : (
                            <div className="restricted-overview-box">
                                <h4>Currently Restricted Users ({restrictedUsers.length})</h4>
                                {restrictedUsers.length === 0 ? (
                                    <div className="admin-empty-state">
                                        <span style={{ fontSize: "24px" }}>🛡️</span>
                                        <p>No users are currently suspended or banned.</p>
                                        <small style={{ color: "#94a3b8" }}>Select a user from the list on the left to issue warnings or take moderation actions.</small>
                                    </div>
                                ) : (
                                    <div className="moderation-user-list">
                                        {restrictedUsers.map((u) => (
                                            <div
                                                key={u.phone_number}
                                                className="moderation-user-item restricted"
                                                onClick={() => setSelectedUser(u)}
                                            >
                                                <div className="user-avatar-circle">
                                                    {u.avatar_url ? (
                                                        <img src={u.avatar_url} alt={u.display_name} />
                                                    ) : (
                                                        u.display_name?.charAt(0)?.toUpperCase() || "U"
                                                    )}
                                                </div>
                                                <div className="user-mini-details">
                                                    <strong className="user-name">{u.display_name}</strong>
                                                    <span className="user-phone">{u.phone_number}</span>
                                                </div>
                                                <AccountStatusBadge status={u.account_status} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Moderation;
