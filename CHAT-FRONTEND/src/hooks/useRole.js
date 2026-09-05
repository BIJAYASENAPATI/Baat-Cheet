import {
    useAuth,
} from "./useAuth";

import {
    USER_ROLES,
} from "../utils/constants";


export function useRole() {

    const {
        role,
    } = useAuth();


    return {

        role,

        isUser:
            role ===
            USER_ROLES.USER,

        isAdmin:
            role ===
            USER_ROLES.SYSTEM_ADMIN,
    };
}
