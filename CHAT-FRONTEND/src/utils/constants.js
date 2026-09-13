const resolveBackendUrl = (configuredUrl, fallbackDefault = "http://localhost:5000") => {
    const envUrl = configuredUrl || fallbackDefault;
    if (typeof window !== "undefined" && window.location?.hostname) {
        const currentHost = window.location.hostname;
        const isLocalIp = /^((192\.168\.)|(10\.)|(172\.(1[6-9]|2[0-9]|3[0-1])\.))/.test(currentHost);
        if (isLocalIp) {
            return envUrl.replace("localhost", currentHost).replace("127.0.0.1", currentHost);
        }
    }
    return envUrl;
};

export const API_URL = resolveBackendUrl(import.meta.env.VITE_API_URL);
export const SOCKET_URL = resolveBackendUrl(import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL);


export const USER_ROLES = {
    USER: "USER",
    SYSTEM_ADMIN: "SYSTEM_ADMIN",
};


export const ACCOUNT_STATUS = {
    ACTIVE: "ACTIVE",
    SUSPENDED: "SUSPENDED",
    BANNED: "BANNED",
};