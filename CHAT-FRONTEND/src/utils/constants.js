const resolveBackendUrl = () => {
    const envUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
    if (typeof window !== "undefined" && window.location?.hostname) {
        const currentHost = window.location.hostname;
        if (currentHost !== "localhost" && currentHost !== "127.0.0.1") {
            return envUrl.replace("localhost", currentHost).replace("127.0.0.1", currentHost);
        }
    }
    return envUrl;
};

export const API_URL = resolveBackendUrl();
export const SOCKET_URL = resolveBackendUrl();


export const USER_ROLES = {
    USER: "USER",
    SYSTEM_ADMIN: "SYSTEM_ADMIN",
};


export const ACCOUNT_STATUS = {
    ACTIVE: "ACTIVE",
    SUSPENDED: "SUSPENDED",
    BANNED: "BANNED",
};