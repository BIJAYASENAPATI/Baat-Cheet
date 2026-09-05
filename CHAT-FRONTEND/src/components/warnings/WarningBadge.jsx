import { useSelector } from "react-redux";
import { useGetWarningsQuery } from "../../api/warningApi";

const WarningBadge = () => {
    const isAuthenticated = useSelector(
        (state) => Boolean(state.auth?.isAuthenticated && state.auth?.accessToken)
    );

    const { data: warnings = [], isLoading } = useGetWarningsQuery(
        {
            acknowledged: false,
            limit: 100,
            offset: 0,
        },
        {
            skip: !isAuthenticated,
            refetchOnMountOrArgChange: true,
        }
    );

    if (isLoading || !Array.isArray(warnings)) {
        return null;
    }

    const unacknowledgedCount = warnings.length;

    if (unacknowledgedCount === 0) {
        return null;
    }

    const displayCount = unacknowledgedCount > 99 ? "99+" : unacknowledgedCount;

    return (
        <span
            className="sidebar-badge warning-badge"
            aria-label={`${displayCount} unacknowledged warnings`}
        >
            {displayCount}
        </span>
    );
};

export default WarningBadge;
