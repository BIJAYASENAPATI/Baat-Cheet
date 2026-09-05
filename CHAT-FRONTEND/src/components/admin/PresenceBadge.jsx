const PresenceBadge = ({ isOnline }) => {
    return (
        <span className={`badge ${isOnline ? "success" : "secondary"}`}>
            {isOnline ? "Online" : "Offline"}
        </span>
    );
};

export default PresenceBadge;
