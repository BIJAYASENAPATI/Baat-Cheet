import { io } from "socket.io-client";

import {
    SOCKET_URL,
} from "../utils/constants";


let socket = null;
let currentToken = null;
let pageshowHandler = null;


export const connectSocket = (
    accessToken
) => {
    if (!accessToken) {
        disconnectSocket();
        return null;
    }

    // Reuse existing active socket if connecting with the exact same token
    if (socket && currentToken === accessToken) {
        if (!socket.connected && !socket.active) {
            socket.connect();
        }
        return socket;
    }

    if (socket) {
        socket.disconnect();
        socket = null;
    }

    currentToken = accessToken;

    if (pageshowHandler) {
        window.removeEventListener("pageshow", pageshowHandler);
        pageshowHandler = null;
    }


    socket = io(
        SOCKET_URL,
        {
            auth: {
                token: accessToken,
            },
            transports: ["websocket", "polling"],
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        }
    );

    socket.on("connect", () => {
        console.log("SOCKET CONNECTED:", socket.id);
    });

    socket.on("disconnect", (reason) => {
        console.log("SOCKET DISCONNECTED:", reason);
    });

    socket.on("connect_error", (err) => {
        const msg = String(err?.message || "");
        if (
            msg.includes("Authentication") ||
            msg.includes("token") ||
            msg.includes("Unauthorized") ||
            msg.includes("expired") ||
            err?.data?.status === 401 ||
            err?.data?.status === 400
        ) {
            disconnectSocket();
        }
    });

    // Auto-reconnect when restoring from Back-Forward Cache (bfcache)
    pageshowHandler = () => {
        if (socket && !socket.connected) {
            socket.connect();
        }
    };
    window.addEventListener("pageshow", pageshowHandler);


    return socket;
};


export const getSocket = () =>
    socket;


export const disconnectSocket =
    () => {
        if (pageshowHandler) {
            window.removeEventListener("pageshow", pageshowHandler);
            pageshowHandler = null;
        }

        if (!socket) {
            currentToken = null;
            return;
        }

        socket.disconnect();
        socket = null;
        currentToken = null;
    };
