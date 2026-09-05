const AccountStatusBadge = ({ status }) => {
    const normalized = String(status || "ACTIVE").toUpperCase();

    return (
        <span className={`badge ${
            normalized === "BANNED"
                ? "danger"
                : normalized === "SUSPENDED"
                ? "warning"
                : "success"
        }`}>
            {normalized}
        </span>
    );
};

export default AccountStatusBadge;
