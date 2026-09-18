import { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useGetAdminUsersQuery, useSearchAdminUsersQuery } from "../../api/userApi";
import AccountStatusBadge from "../../components/admin/AccountStatusBadge";
import RoleBadge from "../../components/admin/RoleBadge";
import PresenceBadge from "../../components/admin/PresenceBadge";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
    { value: "ALL", label: "All Statuses" },
    { value: "ACTIVE", label: "Active" },
    { value: "SUSPENDED", label: "Suspended" },
    { value: "BANNED", label: "Banned" },
];

const ROLE_OPTIONS = [
    { value: "ALL", label: "All Roles" },
    { value: "USER", label: "User" },
    { value: "SYSTEM_ADMIN", label: "System Admin" },
];

function AdminFilterSelect({ label, value, onChange, options, minWidth = "140px" }) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("touchstart", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [isOpen]);

    const selectedOption = options.find((opt) => opt.value === value) || options[0];

    return (
        <div className="admin-filter-select-group">
            {label && <span className="admin-filter-label">{label}</span>}
            <div
                className={`custom-select-wrapper admin-inline-select ${isOpen ? "open" : ""}`}
                ref={dropdownRef}
                style={{ minWidth }}
            >
                <button
                    type="button"
                    className={`custom-select-trigger ${isOpen ? "open" : ""}`}
                    onClick={() => setIsOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                >
                    <span className="custom-select-value">
                        {selectedOption?.label || "Select..."}
                    </span>
                    <span className={`custom-select-arrow ${isOpen ? "rotated" : ""}`}>
                        ▾
                    </span>
                </button>

                {isOpen && (
                    <div
                        className="custom-select-dropdown"
                        role="listbox"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                    >
                        {options.map((opt) => {
                            const isSelected = opt.value === value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    className={`custom-select-option ${isSelected ? "selected" : ""}`}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setIsOpen(false);
                                    }}
                                    role="option"
                                    aria-selected={isSelected}
                                >
                                    <span>{opt.label}</span>
                                    {isSelected && <span className="custom-select-check">✓</span>}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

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

    const visibleUsers = useMemo(() => {
        if (!searchTerm) return Array.isArray(users) ? users : [];
        if ((isSearching || isSearchFetching) && Array.isArray(users) && users.length > 0) {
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
    }, [searchTerm, searchResults, users, isSearching, isSearchFetching]);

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

            <div className="admin-toolbar">
                <div style={{ position: "relative", display: "flex", alignItems: "center", flex: 1, maxWidth: "320px", minWidth: "220px" }}>
                    <input
                        id="user-search-input"
                        name="userSearch"
                        type="text"
                        className="form-input search-input"
                        style={{ width: "100%", paddingRight: searchInput ? "34px" : "14px" }}
                        value={searchInput}
                        placeholder="Search by name, phone number, or email..."
                        autoComplete="off"
                        onChange={(e) => {
                            setSearchInput(e.target.value);
                            setOffset(0);
                        }}
                    />
                    {searchInput && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchInput("");
                                setOffset(0);
                            }}
                            style={{
                                position: "absolute",
                                right: "8px",
                                background: "none",
                                border: "none",
                                color: "#94a3b8",
                                cursor: "pointer",
                                fontSize: "13px",
                                width: "22px",
                                height: "22px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: 0,
                            }}
                            title="Clear search"
                            aria-label="Clear search"
                        >
                            ✕
                        </button>
                    )}
                </div>

                <AdminFilterSelect
                    label="Status:"
                    value={statusFilter}
                    onChange={(val) => {
                        setStatusFilter(val);
                        setOffset(0);
                    }}
                    options={STATUS_OPTIONS}
                    minWidth="140px"
                />

                <AdminFilterSelect
                    label="Role:"
                    value={roleFilter}
                    onChange={(val) => {
                        setRoleFilter(val);
                        setOffset(0);
                    }}
                    options={ROLE_OPTIONS}
                    minWidth="150px"
                />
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

            {!searchTerm && users.length > 0 && (
                <div className="admin-pagination-bar">
                    <button
                        type="button"
                        className="admin-btn secondary sm"
                        disabled={offset === 0}
                        onClick={() => {
                            setOffset((prev) => Math.max(0, prev - PAGE_SIZE));
                            const appContent = document.querySelector(".admin-layout .app-content");
                            if (appContent) appContent.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                    >
                        ← Previous
                    </button>

                    <span className="pagination-info">
                        Page {Math.floor(offset / PAGE_SIZE) + 1}
                        <span style={{ fontWeight: "normal", color: "#94a3b8", marginLeft: "6px" }}>
                            ({offset + 1}–{offset + users.length})
                        </span>
                    </span>

                    <button
                        type="button"
                        className="admin-btn secondary sm"
                        disabled={users.length < PAGE_SIZE}
                        onClick={() => {
                            setOffset((prev) => prev + PAGE_SIZE);
                            const appContent = document.querySelector(".admin-layout .app-content");
                            if (appContent) appContent.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                    >
                        Next →
                    </button>
                </div>
            )}
        </div>
    );
}

export default Users;
