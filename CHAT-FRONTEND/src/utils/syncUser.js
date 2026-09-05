import {
    setCurrentUser,
} from "../store/slices/authSlice";

import {
    extractUserFromResponse,
} from "./userHelpers";


export const syncUserFromResponse = (
    response,
    dispatch
) => {

    const user =
        extractUserFromResponse(
            response
        );


    if (!user) {
        return null;
    }


    dispatch(
        setCurrentUser(
            user
        )
    );


    return user;
};
