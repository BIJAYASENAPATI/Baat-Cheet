const RoleBadge = ({ role }) => {
    const normalized = String(role || "USER").toUpperCase();

    return (
        <span className={`badge ${normalized === "SYSTEM_ADMIN" ? "primary" : "secondary"}`}>
            {normalized === "SYSTEM_ADMIN" ? "ADMIN" : "USER"}
        </span>
    );
};

export default RoleBadge;
