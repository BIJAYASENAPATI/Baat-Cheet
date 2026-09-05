const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const USER_KEY = "authUser";

// Clear any existing legacy authentication tokens from localStorage so previous browser-persistent logins are reset.
try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
} catch {
    // Ignore if localStorage is unavailable
}

export const tokenService = {

    getAccessToken() {
        return sessionStorage.getItem(ACCESS_TOKEN_KEY);
    },


    setAccessToken(token) {
        if (!token) return;

        sessionStorage.setItem(
            ACCESS_TOKEN_KEY,
            token
        );
    },


    getRefreshToken() {
        return sessionStorage.getItem(REFRESH_TOKEN_KEY);
    },


    setRefreshToken(token) {
        if (!token) return;

        sessionStorage.setItem(
            REFRESH_TOKEN_KEY,
            token
        );
    },


    getUser() {
        const user = sessionStorage.getItem(USER_KEY);

        if (!user) {
            return null;
        }

        try {
            return JSON.parse(user);
        } catch {
            return null;
        }
    },


    setUser(user) {
        if (!user) return;

        sessionStorage.setItem(
            USER_KEY,
            JSON.stringify(user)
        );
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

        sessionStorage.removeItem(
            ACCESS_TOKEN_KEY
        );

        sessionStorage.removeItem(
            REFRESH_TOKEN_KEY
        );

        sessionStorage.removeItem(
            USER_KEY
        );

        try {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            localStorage.removeItem(REFRESH_TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
        } catch {
            // Ignore if localStorage is unavailable
        }
    },
};