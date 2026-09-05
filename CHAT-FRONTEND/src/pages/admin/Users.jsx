import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useGetAdminUsersQuery, useSearchAdminUsersQuery } from "../../api/userApi";
import AccountStatusBadge from "../../components/admin/AccountStatusBadge";
import RoleBadge from "../../components/admin/RoleBadge";
import PresenceBadge from "../../components/admin/PresenceBadge";

const PAGE_SIZE = 50;

function Users() {
    const navigate = useNavigate();
    const [offset, setOffset] = useState(0);
    const [searchInput, setSearchInput] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [roleFilter, setRoleFilter] = useState("ALL");

    const searchTerm = searchInput.trim();

    const {
        data: users = [],
        isLoading,
        isFetching,
        error,
    } = useGetAdminUsersQuery(
        { limit: PAGE_SIZE, offset },
        { skip: Boolean(searchTerm) }
    );

    const {
        data: searchResults = [],
        isLoading: isSearching,
        isFetching: isSearchFetching,
        error: searchError,
    } = useSearchAdminUsersQuery(searchTerm, {
        skip: !searchTerm,
    });

    const visibleUsers = searchTerm
        ? (Array.isArray(searchResults) ? searchResults : [])
        : (Array.isArray(users) ? users : []);

    const filteredUsers = useMemo(() => {
        return visibleUsers.filter((u) => {
            if (statusFilter !== "ALL" && u.account_status !== statusFilter) {
                return false;
            }
            if (roleFilter !== "ALL" && u.system_role !== roleFilter) {
                return false;
            }
            return true;
        });
    }, [visibleUsers, statusFilter, roleFilter]);

    const loading = isLoading || isFetching || isSearching || isSearchFetching;
    const activeError = searchTerm ? searchError : error;

    return (
        <div className="admin-page-wrapper">
            <div className="admin-page-header">
                <div>
                    <h1 className="admin-page-title">User Management</h1>
                    <p className="admin-page-desc">
                        Browse, search, and inspect system users and account states.
                    </p>
                </div>
            </div>

            <div className="admin-toolbar" style={{ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                    type="search"
                    className="form-input"
                    style={{ maxWidth: "320px", flex: 1 }}
                    value={searchInput}
                    placeholder="Search by name, phone number, or email..."
                    onChange={(e) => {
                        setSearchInput(e.target.value);
                        setOffset(0);
                    }}
                />

                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <label style={{ fontSize: "13px", fontWeight: "600", color: "#64748b" }}>Status:</label>
                    <select
                        className="form-input"
                        style={{ width: "auto", minWidth: "130px" }}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">Active</option>
                        <option value="SUSPENDED">Suspended</option>
                        <option value="BANNED">Banned</option>
                    </select>
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <label style={{ fontSize: "13px", fontWeight: "600", color: "#64748b" }}>Role:</label>
                    <select
                        className="form-input"
                        style={{ width: "auto", minWidth: "150px" }}
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                    >
                        <option value="ALL">All Roles</option>
                        <option value="USER">User</option>
                        <option value="SYSTEM_ADMIN">System Admin</option>
                    </select>
                </div>
            </div>

            {activeError && (
                <div className="admin-error-text">
                    Unable to load users. Please check server connection.
                </div>
            )}

            {loading ? (
                <div className="admin-loading-text">Loading user directory...</div>
            ) : filteredUsers.length === 0 ? (
                <div className="admin-empty-state">
                    <p>
                        {searchTerm || statusFilter !== "ALL" || roleFilter !== "ALL"
                            ? "No users found matching the selected search criteria and filters."
                            : "No users registered in system."}
                    </p>
                </div>
            ) : (
                <div className="admin-card">
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Phone Number</th>
                                    <th>Role</th>
                                    <th>Account Status</th>
                                    <th>Presence</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredUsers.map((user, idx) => (
                                    <tr key={user.phone_number || user.id || idx}>
                                        <td>
                                            <div className="admin-user-mini-item" style={{ background: "transparent", border: "none", padding: 0 }}>
                                                <div className="user-avatar-circle">
                                                    {user.avatar_url ? (
                                                        <img src={user.avatar_url} alt={user.display_name} />
                                                    ) : (
                                                        user.display_name?.charAt(0)?.toUpperCase() || "U"
                                                    )}
                                                </div>
                                                <div className="user-mini-details">
                                                    <strong>{user.display_name}</strong>
                                                    <span>{user.email || "No email set"}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{user.phone_number}</td>
                                        <td>
                                            <RoleBadge role={user.system_role} />
                                        </td>
                                        <td>
                                            <AccountStatusBadge status={user.account_status} />
                                        </td>
                                        <td>
                                            <PresenceBadge isOnline={user.is_online} />
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className="admin-btn secondary"
                                                onClick={() =>
                                                    navigate(
                                                        `/admin/users/${encodeURIComponent(user.phone_number)}`
                                                    )
                                                }
                                            >
                                                View Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {!searchTerm && (
                <div className="admin-header-actions" style={{ justifyContent: "center", marginTop: "16px" }}>
                    <button
                        type="button"
                        className="admin-btn secondary"
                        disabled={offset === 0}
                        onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                    >
                        ← Previous
                    </button>

                    <span style={{ display: "flex", alignItems: "center", fontSize: "14px", color: "#94a3b8" }}>
                        Offset: {offset} (Page {Math.floor(offset / PAGE_SIZE) + 1})
                    </span>

                    <button
                        type="button"
                        className="admin-btn secondary"
                        disabled={users.length < PAGE_SIZE}
                        onClick={() => setOffset(offset + PAGE_SIZE)}
                    >
                        Next →
                    </button>
                </div>
            )}
        </div>
    );
}

export default Users;
