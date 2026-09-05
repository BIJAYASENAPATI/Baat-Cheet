import {
    useGetFriendRequestsQuery,
} from "../../api/friendRequestApi";


function FriendRequestBadge() {

    const {
        data: requests,
    } =
        useGetFriendRequestsQuery({

            type:
                "incoming",

            status:
                "pending",
        });


    const count =
        Array.isArray(requests)
            ? requests.length
            : 0;


    if (count === 0) {
        return null;
    }


    return (

        <span
            className="friend-request-sidebar-badge"
            aria-label={`${count} pending friend requests`}
        >
            {
                count > 99
                    ? "99+"
                    : count
            }
        </span>
    );
}


export default FriendRequestBadge;
