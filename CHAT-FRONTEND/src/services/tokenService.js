const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const USER_KEY = "authUser";

export const tokenService = {

    getAccessToken() {
        try {
            return localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
        } catch {
            return null;
        }
    },


    setAccessToken(token) {
        if (!token) return;

        try {
            localStorage.setItem(ACCESS_TOKEN_KEY, token);
            sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
        } catch {}
    },


    getRefreshToken() {
        try {
            return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY);
        } catch {
            return null;
        }
    },


    setRefreshToken(token) {
        if (!token) return;

        try {
            localStorage.setItem(REFRESH_TOKEN_KEY, token);
            sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
        } catch {}
    },


    getUser() {
        try {
            const rawUser = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
            if (!rawUser) {
                return null;
            }
            return JSON.parse(rawUser);
        } catch {
            return null;
        }
    },


    setUser(user) {
        if (!user) return;

        try {
            const serialized = JSON.stringify(user);
            localStorage.setItem(USER_KEY, serialized);
            sessionStorage.setItem(USER_KEY, serialized);
        } catch {}
    },


    setAuth({
        accessToken,
        refreshToken,
        user,
    }) {
        if (accessToken) {
            this.setAccessToken(accessToken);
        }

        if (refreshToken) {
            this.setRefreshToken(refreshToken);
        }

        if (user) {
            this.setUser(user);
        }
    },


    clearAuth() {
        try {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            localStorage.removeItem(REFRESH_TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
        } catch {}

        try {
            sessionStorage.removeItem(ACCESS_TOKEN_KEY);
            sessionStorage.removeItem(REFRESH_TOKEN_KEY);
            sessionStorage.removeItem(USER_KEY);
        } catch {}
    },
};