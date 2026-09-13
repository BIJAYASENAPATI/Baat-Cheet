const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const { User, Chat, ChatParticipant, FriendRequest, Message, MessageReaction, StarredMessage, Notification, BlockedUser, RefreshToken, LiveLocation, Sequelize, } = require("../db/db");

const { Op } = Sequelize;

// Socket feature modules
const { registerCallHandlers, handleCallDisconnect, } = require("./call");
const { registerGroupCallHandlers, handleGroupCallDisconnect } = require("./group-call");
const registerScreenShareHandlers = require("./screen-share");
const { registerWhiteboardHandlers, handleWhiteboardDisconnect, } = require("./whiteboard");
const { emitNewNotification } = require("./notificationEvents");

let ioInstance = null;

// In-memory store for active live-location sessions
// key: `${chat_id}:${user_id}` → { chat_id, user_id, timer, expires_at }
const liveLocationSessions = new Map();

async function isDirectChatBlocked(chatId, userId) {
    const chat = await Chat.findByPk(chatId, {
        include: [
            {
                model: User,
                as: "participants",
                attributes: ["phone_number"],
            },
        ],
    });

    if (!chat) {
        return false;
    }

    // Blocking does not affect GROUP chats
    if (chat.chat_type !== "DIRECT") {
        return false;
    }

    const participantIds = chat.participants.map(
        (participant) => participant.phone_number
    );

    const otherUser = participantIds.find(
        (id) => id !== userId
    );

    // Self chat
    if (!otherUser) {
        return false;
    }

    const block = await BlockedUser.findOne({
        where: {
            [Op.or]: [
                { blocker: userId, blocked: otherUser, },
                { blocker: otherUser, blocked: userId, },
            ],
        },
    });

    return !!block;
}

async function validateMentions(chatId, mentions) {
    if (!mentions) {
        return [];
    }

    if (!Array.isArray(mentions)) {
        throw new Error("mentions must be an array");
    }

    if (mentions.length === 0) {
        return [];
    }

    const uniqueMentions = [...new Set(mentions)];

    const participants = await ChatParticipant.findAll({
        where: {
            chat_id: chatId,
            user_id: { [Op.in]: uniqueMentions, },
        },
        attributes: ["user_id"],
    });

    const participantIds = participants.map(
        (participant) => participant.user_id
    );

    const invalidMentions = uniqueMentions.filter(
        (userId) => !participantIds.includes(userId)
    );

    if (invalidMentions.length > 0) {
        throw new Error(`Invalid mention user(s): ${invalidMentions.join(", ")}`);
    }

    return uniqueMentions;
}

function initSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: { origin: "*" }, // tighten this to your frontend's origin in production
    });

    ioInstance = io;

    // Tracks which socket ids belong to which user, so we only flip
    // is_online false once ALL of a user's tabs/devices have disconnected.
    const onlineUsers = new Map(); // phone_number -> Set<socket.id>


    // ============================================================
    // SOCKET AUTHENTICATION
    // Only ACCESS TOKEN is accepted here, Refresh tokens are used only by POST /auth/refresh.
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(" ")[1];

            if (!token) {
                return next(new Error("No access token provided"));
            }

            // Verify JWT signature + expiration
            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            if (!decoded.phone_number) {
                return next(new Error("Invalid access token payload"));
            }

            // Make sure user still exists
            const user = await User.findByPk(decoded.phone_number);

            if (!user) {
                return next(new Error("User no longer exists"));
            }

            // Prevent disabled accounts from connecting
            if (user.is_active === false) {
                return next(new Error("This account has been disabled"));
            }

            // ============================================================
            // ACCOUNT MODERATION STATUS

            // Permanent ban
            if (user.account_status === "BANNED") {
                return next(new Error("Your account has been banned"));
            }


            // Temporary suspension
            if (user.account_status === "SUSPENDED") {

                const now = new Date();

                // Invalid suspension state
                if (!user.suspended_until) {
                    return next(new Error("Your account is temporarily suspended"));
                }

                const suspendedUntil = new Date(user.suspended_until);

                // Suspension still active
                if (suspendedUntil > now) {
                    return next(new Error("Your account is temporarily suspended"));
                }

                // Suspension expired -> automatically reactivate
                user.account_status = "ACTIVE";
                user.suspended_until = null;
                user.moderation_reason = null;
                user.moderated_by = null;
                user.moderated_at = null;

                await user.save();
            }

            // Use current database values instead of stale JWT values
            socket.user = {
                phone_number: user.phone_number,
                display_name: user.display_name,
                system_role: user.system_role,
            };

            return next();

        } catch (error) {
            if (error.name === "TokenExpiredError") {
                return next(new Error("Access token expired"));
            }

            return next(new Error("Invalid access token"));
        }
    });


    // ============================================================
    // CONNECTION
    io.on("connection", async (socket) => {
        const me = socket.user.phone_number;

        // ============================================================
        // REGISTER SOCKET FEATURE MODULES — EXACTLY ONCE

        registerCallHandlers(io, socket);
        registerGroupCallHandlers(io, socket);
        registerScreenShareHandlers(io, socket);
        registerWhiteboardHandlers(io, socket);

        try {
            // Personal room — lets the server reach this user by phone_number
            // regardless of which chat screen they currently have open.
            socket.join(`user:${me}`);
            const cleanMe = String(me || "").trim().replace(/^\+/, "");
            if (cleanMe) {
                socket.join(`user:${cleanMe}`);
                socket.join(`user:+${cleanMe}`);
            }
            console.log("Joined personal room:", `user:${me}`, "socket:", socket.id);

            // Auto-join every chat this user already belongs to, so messages
            // arrive live without the client having to "join" each one manually.
            const memberships = await ChatParticipant.findAll({ where: { user_id: me } });
            memberships.forEach((m) => socket.join(`chat:${m.chat_id}`));

            // Presence: mark online only when this is the user's FIRST active socket
            if (!onlineUsers.has(me)) onlineUsers.set(me, new Set());
            onlineUsers.get(me).add(socket.id);

            if (onlineUsers.get(me).size === 1) {
                await User.update({ is_online: true }, { where: { phone_number: me } });
                io.emit("userOnline", { userId: me, is_online: true });
                io.emit("user_status_changed", { userId: me, is_online: true });
            }

            // Auto deliver pending messages when this user reconnects
            const myChatIds = memberships.map((m) => m.chat_id);

            if (myChatIds.length > 0) {

                const pendingMessages = await Message.findAll({
                    where: {
                        chat_id: { [Op.in]: myChatIds },
                        sender_id: { [Op.ne]: me },
                        status: "SENT"
                    },
                    attributes: ["id", "chat_id"]
                });

                if (pendingMessages.length > 0) {

                    const ids = pendingMessages.map((m) => m.id);
                    await Message.update(
                        { status: "DELIVERED" },
                        { where: { id: { [Op.in]: ids } } }
                    );

                    const affectedChats = [...new Set(pendingMessages.map((m) => m.chat_id)),];

                    affectedChats.forEach((chat_id) => {

                        io.to(`chat:${chat_id}`).emit("messageDelivered",
                            { chat_id, message_id: null, status: "DELIVERED", }
                        );
                    });
                }
            }
        } catch (err) {
            socket.emit("errorEvent", { error: err.message });
        }


        // ============================================================
        // join → explicitly join a chat room (e.g. right after creating a new
        // conversation, so you don't have to reconnect to start receiving it)
        socket.on("join", async ({ chat_id }) => {
            try {
                const membership = await ChatParticipant.findOne({ where: { chat_id, user_id: me } });
                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat" });
                }
                socket.join(`chat:${chat_id}`);
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // leave → leave a chat room (e.g. after leaving group)
        socket.on("leave", ({ chat_id }) => {
            try {
                if (chat_id) {
                    socket.leave(`chat:${chat_id}`);
                }
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });


        // ============================================================
        // SEND MESSAGE
        socket.on("sendMessage",
            async ({ chat_id, type, content, reply_to_id, mentions, location_latitude, location_longitude, location_address, location_label, location_accuracy }) => {
                try {
                    if (!chat_id || !content) {
                        return socket.emit("errorEvent", { error: "chat_id and content are required", });
                    }

                    // Check membership
                    const membership = await ChatParticipant.findOne({
                        where: { chat_id, user_id: me, is_left: false },
                    });

                    if (!membership) {
                        return socket.emit("errorEvent", { error: "You can't send messages to this group because you're no longer a participant." });
                    }

                    // ------------------------------------------------
                    // BLOCK CHECK
                    // DIRECT -> blocked users cannot message
                    // GROUP  -> blocking does not affect messaging
                    const blocked = await isDirectChatBlocked(chat_id, me);

                    if (blocked) {
                        return socket.emit("errorEvent", { error: "You cannot message this user", });
                    }

                    // ------------------------------------------------
                    // VALIDATE MENTIONS
                    let validMentions = [];

                    try {
                        validMentions = await validateMentions(
                            chat_id, mentions
                        );
                    } catch (error) {
                        return socket.emit("errorEvent", { error: error.message, });
                    }

                    // ------------------------------------------------
                    // VALIDATE REPLY
                    if (reply_to_id) {
                        const original = await Message.findOne({
                            where: { id: reply_to_id, chat_id, },
                        });

                        if (!original) {
                            return socket.emit("errorEvent", { error: "reply_to_id does not belong to this chat", });
                        }
                    }

                    // ------------------------------------------------
                    // EXTRACT LOCATION FIELDS
                    let locLat = location_latitude ?? null;
                    let locLng = location_longitude ?? null;
                    let locAddr = location_address ?? null;
                    let locLabel = location_label ?? null;
                    let locAcc = location_accuracy ?? null;

                    if ((!locLat || !locLng) && (type === "LOCATION" || (typeof content === "string" && (content.startsWith('{"type":"location"') || content.startsWith('{"type":"live_location"'))))) {
                        try {
                            const parsed = JSON.parse(content);
                            if (parsed.lat != null) locLat = parsed.lat;
                            if (parsed.lng != null) locLng = parsed.lng;
                            if (parsed.address) locAddr = parsed.address;
                            if (parsed.label) locLabel = parsed.label;
                            if (parsed.accuracy != null) locAcc = parsed.accuracy;
                        } catch (e) {}
                    }

                    // ------------------------------------------------
                    // CREATE MESSAGE
                    const message = await Message.create({
                        chat_id,
                        sender_id: me,
                        type: type || (locLat != null ? "LOCATION" : "TEXT"),
                        content,
                        location_latitude: locLat,
                        location_longitude: locLng,
                        location_address: locAddr,
                        location_label: locLabel,
                        location_accuracy: locAcc,
                        status: "SENT",
                        reply_to_id: reply_to_id || null,

                        // IMPORTANT:  Your Message model must contain `mentions`
                        mentions: validMentions,
                    });

                    // ------------------------------------------------
                    // FETCH FULL MESSAGE WITH SENDER RELATION
                    const fullMessage = await Message.findByPk(message.id, {
                        include: [
                            {
                                model: User,
                                as: "sender",
                                attributes: [
                                    "phone_number",
                                    "display_name",
                                    "avatar_url",
                                ],
                            },
                            {
                                model: Message,
                                as: "repliedMessage",
                                include: [
                                    {
                                        model: User,
                                        as: "sender",
                                        attributes: [
                                            "phone_number",
                                            "display_name",
                                        ],
                                    },
                                ],
                            },
                            {
                                model: MessageReaction,
                                as: "reactions",
                            },
                        ],
                    });

                    // ------------------------------------------------
                    // BROADCAST MESSAGE TO CHAT ROOM AND ALL PARTICIPANTS' USER ROOMS
                    const allParticipants = await ChatParticipant.findAll({
                        where: { chat_id },
                    });

                    const messagePayload = fullMessage || message;
                    io.to(`chat:${chat_id}`).emit("receiveMessage", messagePayload);
                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit("receiveMessage", messagePayload);
                    });

                    // ------------------------------------------------
                    // FIND OTHER PARTICIPANTS
                    const otherParticipants = await ChatParticipant.findAll({
                        where: {
                            chat_id,
                            user_id: { [Op.ne]: me, },
                        },
                        include: [
                            {
                                model: User,
                                attributes: ["phone_number", "display_name", "is_online",],
                            },
                        ],
                    });

                    // ------------------------------------------------
                    // ONLINE DELIVERY
                    const onlineParticipants = otherParticipants.filter(
                        (participant) => onlineUsers.has(
                            participant.user_id
                        ) &&
                            onlineUsers.get(
                                participant.user_id
                            ).size > 0
                    );

                    if (onlineParticipants.length > 0) {
                        await message.update({ status: "DELIVERED", });

                        const deliveredPayload = {
                            chat_id,
                            message_id: message.id,
                            status: "DELIVERED",
                        };

                        io.to(`chat:${chat_id}`).emit("messageDelivered", deliveredPayload);
                        allParticipants.forEach((p) => {
                            io.to(`user:${p.user_id}`).emit("messageDelivered", deliveredPayload);
                        });
                    }

                    // ------------------------------------------------
                    // NOTIFICATIONS
                    const now = new Date();

                    const notifyList = otherParticipants.filter(
                        (participant) => {
                            const isMentioned = validMentions.includes(participant.user_id);

                            const isMuted = participant.is_muted === true && (
                                participant.mute_until === null || new Date(participant.mute_until) > now
                            );

                            // Mention always overrides mute
                            if (isMentioned) {
                                return true;
                            }

                            // Muted users do not receive
                            // normal message notification
                            if (isMuted) {
                                return false;
                            }

                            return true;
                        }
                    );

                    if (notifyList.length > 0) {
                        const createdNotifs = await Notification.bulkCreate(
                            notifyList.map(
                                (participant) => {
                                    const isMentioned = validMentions.includes(participant.user_id);

                                    return {
                                        user_id: participant.user_id,
                                        type: "NEW_MESSAGE",
                                        chat_id,
                                        message_id: message.id,

                                        body: isMentioned
                                            ? `${socket.user.display_name || me} mentioned you`
                                            : `New message from ${socket.user.display_name || me}`,

                                        is_read: false,
                                        is_mention: isMentioned,
                                    };
                                }
                            ),
                            { returning: true }
                        );

                        if (Array.isArray(createdNotifs)) {
                            createdNotifs.forEach((notif) => {
                                const data = notif.toJSON ? notif.toJSON() : notif;
                                emitNewNotification(io, data.user_id, data);
                            });
                        }
                    }
                } catch (err) {
                    console.error("sendMessage error:", err);
                    socket.emit("errorEvent", { error: err.message, });
                }
            }
        );


        // typing → notify everyone else in the chat room that you're typing
        socket.on("typing", async ({ chat_id }) => {
            try {
                if (!chat_id) return socket.emit("errorEvent", { error: "chat_id is required" });

                const membership = await ChatParticipant.findOne({ where: { chat_id, user_id: me } });
                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat" });
                }

                // broadcast, not emit — excludes the typer, so you don't see your own indicator
                socket.to(`chat:${chat_id}`).emit("typing", { chat_id, userId: me });
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // stopTyping → clear the indicator for everyone else in the room
        socket.on("stopTyping", async ({ chat_id }) => {
            try {
                if (!chat_id) {
                    return socket.emit("errorEvent", { error: "chat_id is required", });
                }

                const membership = await ChatParticipant.findOne({
                    where: { chat_id, user_id: me, },
                });

                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat", });
                }

                socket.to(`chat:${chat_id}`).emit("stopTyping", { chat_id, userId: me, });

            } catch (err) {
                socket.emit("errorEvent", { error: err.message, });
            }
        });


        // ============================================================
        // MESSAGE SEEN
        socket.on("messageSeen", async ({ chat_id, message_id }) => {
            try {
                if (!chat_id) {
                    return socket.emit("errorEvent", {
                        error: "chat_id is required",
                    });
                }

                // ====================================================
                // 1. VERIFY CHAT MEMBERSHIP
                // ====================================================
                const participant = await ChatParticipant.findOne({
                    where: {
                        chat_id,
                        user_id: me,
                    },
                });

                if (!participant) {
                    return socket.emit("errorEvent", {
                        error: "You are not a participant of this chat",
                    });
                }

                // ====================================================
                // 2. SPECIFIC MESSAGE READ
                // ====================================================
                if (message_id) {
                    const message = await Message.findOne({
                        where: {
                            id: message_id,
                            chat_id,
                        },
                    });

                    if (!message) {
                        return socket.emit("errorEvent", {
                            error: "Message not found",
                        });
                    }

                    // =================================================
                    // 3. UPDATE PER-USER READ POINTER
                    // =================================================
                    const currentLastRead = Number(
                        participant.last_read_message_id || 0
                    );

                    const incomingMessageId = Number(message.id);

                    if (incomingMessageId > currentLastRead) {
                        await participant.update({
                            last_read_message_id: incomingMessageId,
                        });
                    }

                    // Sender does not need to mark their own message READ.
                    if (message.sender_id === me) {
                        return;
                    }

                    // =================================================
                    // 4. UPDATE MESSAGE STATUS
                    // =================================================
                    message.status = "READ";
                    await message.save();

                    const seenAt = new Date();

                    // Mark this user's notifications for this chat as read.
                    try {
                        await Notification.update(
                            {
                                is_read: true,
                            },
                            {
                                where: {
                                    chat_id,
                                    user_id: me,
                                    is_read: false,
                                },
                            }
                        );

                        emitNewNotification(io, me, {
                            type: "NOTIFICATION_READ",
                            chat_id,
                        });
                    } catch (nErr) {
                        console.warn(
                            "Error marking notifications read on messageSeen:",
                            nErr.message
                        );
                    }

                    const seenPayload = {
                        chat_id,
                        message_id: message.id,
                        status: "READ",
                        seenBy: me,
                        seenAt,
                    };

                    // Chat-room broadcast.
                    io.to(`chat:${chat_id}`).emit(
                        "messageSeen",
                        seenPayload
                    );

                    // Personal-room broadcast for multi-device / reconnect state.
                    const allParticipants = await ChatParticipant.findAll({
                        where: { chat_id },
                        attributes: ["user_id"],
                    });

                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit(
                            "messageSeen",
                            seenPayload
                        );
                    });

                    return;
                }

                // ====================================================
                // 5. NO message_id
                //
                // Means: user has read everything currently in chat.
                // ====================================================
                const latestMessage = await Message.findOne({
                    where: {
                        chat_id,
                    },
                    attributes: ["id"],
                    order: [["id", "DESC"]],
                });

                // Monotonically move the user's read pointer forward.
                if (latestMessage) {
                    const latestMessageId = Number(latestMessage.id);

                    await ChatParticipant.update(
                        {
                            last_read_message_id: latestMessageId,
                        },
                        {
                            where: {
                                chat_id,
                                user_id: me,

                                [Op.or]: [
                                    {
                                        last_read_message_id: null,
                                    },
                                    {
                                        last_read_message_id: {
                                            [Op.lt]: latestMessageId,
                                        },
                                    },
                                ],
                            },
                        }
                    );
                }

                // ====================================================
                // 6. KEEP EXISTING BULK READ UPDATE
                // ====================================================
                const where = {
                    chat_id,

                    sender_id: {
                        [Op.ne]: me,
                    },

                    status: {
                        [Op.ne]: "READ",
                    },
                };

                const seenAt = new Date();

                const [count] = await Message.update(
                    {
                        status: "READ",
                    },
                    {
                        where,
                    }
                );

                // Mark this user's notifications for this chat as read.
                try {
                    await Notification.update(
                        {
                            is_read: true,
                        },
                        {
                            where: {
                                chat_id,
                                user_id: me,
                                is_read: false,
                            },
                        }
                    );

                    emitNewNotification(io, me, {
                        type: "NOTIFICATION_READ",
                        chat_id,
                    });
                } catch (nErr) {
                    console.warn(
                        "Error marking notifications read on messageSeen:",
                        nErr.message
                    );
                }

                if (count > 0) {
                    const seenPayload = {
                        chat_id,
                        message_id: null,
                        status: "READ",
                        seenBy: me,
                        seenAt,
                    };

                    io.to(`chat:${chat_id}`).emit(
                        "messageSeen",
                        seenPayload
                    );

                    const allParticipants = await ChatParticipant.findAll({
                        where: { chat_id },
                        attributes: ["user_id"],
                    });

                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit(
                            "messageSeen",
                            seenPayload
                        );
                    });
                }

            } catch (err) {
                console.error("messageSeen error:", err);

                socket.emit("errorEvent", {
                    error: err.message,
                });
            }
        });

        // Delete message for everyone
        socket.on("deleteMessage", async ({ message_id }) => {
            try {

                if (!message_id) {
                    return socket.emit("errorEvent", { error: "message_id is required", });
                }

                const message = await Message.findByPk(message_id);

                if (!message) {
                    return socket.emit("errorEvent", { error: "Message not found", });
                }

                const membership = await ChatParticipant.findOne({
                    where: { chat_id: message.chat_id, user_id: me, },
                });

                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat", });
                }

                const meUser = await User.findByPk(me);
                const isOwner = message.sender_id === me;
                const isAdmin = meUser && meUser.system_role === "SYSTEM_ADMIN";

                if (!isOwner && !isAdmin) {
                    return socket.emit("errorEvent", { error: "You can only delete your own messages", });
                }

                if (message.deleted_for_everyone) {
                    return;
                }

                message.deleted_for_everyone = true;
                await message.save();

                await StarredMessage.destroy({ where: { message_id: message.id } });

                io.to(`chat:${message.chat_id}`).emit("messageDeleted",
                    { chat_id: message.chat_id, message_id: message.id, }
                );

            } catch (err) {
                socket.emit("errorEvent", { error: err.message, });
            }
        });

        // Batch delete messages for everyone
        socket.on("batchDeleteMessages", async ({ message_ids }) => {
            try {
                if (!Array.isArray(message_ids) || message_ids.length === 0) {
                    return;
                }

                const messages = await Message.findAll({
                    where: { id: { [Sequelize.Op.in]: message_ids } },
                });

                const meUser = await User.findByPk(me);
                const isAdmin = meUser && meUser.system_role === "SYSTEM_ADMIN";

                for (const msg of messages) {
                    const isOwner = msg.sender_id === me;
                    if (!isOwner && !isAdmin) continue;
                    if (msg.deleted_for_everyone) continue;

                    msg.deleted_for_everyone = true;
                    await msg.save();

                    await StarredMessage.destroy({ where: { message_id: msg.id } });

                    io.to(`chat:${msg.chat_id}`).emit("messageDeleted", {
                        chat_id: msg.chat_id,
                        message_id: msg.id,
                    });
                }
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // React to a message
        socket.on("reactMessage", async ({ message_id, emoji }) => {
            try {

                if (!message_id || !emoji) {
                    return socket.emit("errorEvent", { error: "message_id and emoji are required", });
                }

                const message = await Message.findByPk(message_id);

                if (!message) {
                    return socket.emit("errorEvent", { error: "Message not found", });
                }

                const membership = await ChatParticipant.findOne({
                    where: { chat_id: message.chat_id, user_id: me, },
                });

                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat", });
                }

                await MessageReaction.upsert({ message_id, user_id: me, emoji, });

                io.to(`chat:${message.chat_id}`).emit("messageReaction", {
                    chat_id: message.chat_id, message_id, userId: me, emoji, action: "added",
                });

            } catch (err) {
                socket.emit("errorEvent", { error: err.message, });
            }
        });


        // Remove reaction
        socket.on("removeReaction", async ({ message_id }) => {
            try {
                if (!message_id) {
                    return socket.emit("errorEvent", { error: "message_id is required", });
                }

                const message = await Message.findByPk(message_id);

                if (!message) {
                    return socket.emit("errorEvent", { error: "Message not found", });
                }

                const deleted = await MessageReaction.destroy({
                    where: { message_id, user_id: me, },
                });

                if (!deleted) {
                    return;
                }

                io.to(`chat:${message.chat_id}`).emit("messageReaction", {
                    chat_id: message.chat_id, message_id,
                    userId: me,
                    emoji: null,
                    action: "removed",
                });

            } catch (err) {
                socket.emit("errorEvent", { error: err.message, });
            }
        });

        // Toggle Star Message
        socket.on("toggleStarMessage", async ({ message_id, action }) => {
            try {
                const me = socket.user?.phone_number;
                if (!me) return;

                const message = await Message.findByPk(message_id);
                if (!message) {
                    return socket.emit("errorEvent", { error: "Message not found" });
                }

                const isCall =
                    message.type === "CALL" ||
                    message.message_type === "CALL" ||
                    (message.type === "TEXT" && typeof message.content === "string" && message.content.startsWith('{"callType"'));
                const isSystem = message.type === "SYSTEM" || message.message_type === "SYSTEM";
                if (isCall || isSystem || message.deleted_for_everyone) {
                    return socket.emit("errorEvent", { error: "Deleted messages, call logs and system messages cannot be starred" });
                }

                const membership = await ChatParticipant.findOne({
                    where: { chat_id: message.chat_id, user_id: me },
                });

                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat" });
                }

                const existing = await StarredMessage.findOne({
                    where: { user_id: me, message_id },
                });

                let is_starred = false;
                if (action === "star") {
                    if (!existing) {
                        await StarredMessage.create({
                            user_id: me,
                            message_id,
                            chat_id: message.chat_id,
                        });
                    }
                    is_starred = true;
                } else if (action === "unstar") {
                    if (existing) {
                        await existing.destroy();
                    }
                    is_starred = false;
                } else {
                    // default toggle
                    if (existing) {
                        await existing.destroy();
                        is_starred = false;
                    } else {
                        await StarredMessage.create({
                            user_id: me,
                            message_id,
                            chat_id: message.chat_id,
                        });
                        is_starred = true;
                    }
                }

                // Notify room so active clients update UI in real-time
                io.to(`chat:${message.chat_id}`).emit("messageStarUpdated", {
                    chat_id: message.chat_id,
                    message_id,
                    userId: me,
                    is_starred,
                });
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // batchToggleStarMessages → star/unstar multiple messages in batch
        socket.on("batchToggleStarMessages", async ({ chat_id, message_ids, action = "toggle" }) => {
            try {
                const me = socket.user?.phone_number;
                if (!me) return;

                if (!Array.isArray(message_ids) || message_ids.length === 0) return;

                const messages = await Message.findAll({
                    where: { id: { [Sequelize.Op.in]: message_ids } },
                    attributes: ["id", "chat_id", "type", "content", "deleted_for_everyone"],
                });

                const eligibleMessages = messages.filter((m) => {
                    const isCall =
                        m.type === "CALL" ||
                        m.message_type === "CALL" ||
                        (m.type === "TEXT" && typeof m.content === "string" && m.content.startsWith('{"callType"'));
                    const isSystem = m.type === "SYSTEM" || m.message_type === "SYSTEM";
                    return !isCall && !isSystem && !m.deleted_for_everyone;
                });

                if (eligibleMessages.length === 0) return;

                const eligibleIds = eligibleMessages.map((m) => m.id);
                const existingStarred = await StarredMessage.findAll({
                    where: {
                        user_id: me,
                        message_id: { [Sequelize.Op.in]: eligibleIds },
                    },
                });

                const existingStarredMap = new Set(existingStarred.map((s) => s.message_id));

                let shouldStar = true;
                if (action === "star") {
                    shouldStar = true;
                } else if (action === "unstar") {
                    shouldStar = false;
                } else {
                    const allStarred = eligibleIds.every((id) => existingStarredMap.has(id));
                    shouldStar = !allStarred;
                }

                const updates = {};
                if (shouldStar) {
                    const toCreate = [];
                    for (const m of eligibleMessages) {
                        if (!existingStarredMap.has(m.id)) {
                            toCreate.push({
                                user_id: me,
                                message_id: m.id,
                                chat_id: m.chat_id,
                            });
                        }
                        updates[m.id] = true;
                    }
                    if (toCreate.length > 0) {
                        await StarredMessage.bulkCreate(toCreate, { ignoreDuplicates: true });
                    }
                } else {
                    await StarredMessage.destroy({
                        where: {
                            user_id: me,
                            message_id: { [Sequelize.Op.in]: eligibleIds },
                        },
                    });
                    for (const id of eligibleIds) {
                        updates[id] = false;
                    }
                }

                const chatIds = Array.from(new Set(eligibleMessages.map((m) => m.chat_id)));
                for (const cId of chatIds) {
                    io.to(`chat:${cId}`).emit("messageBatchStarUpdated", {
                        chat_id: cId,
                        userId: me,
                        updates,
                        is_starred: shouldStar,
                    });
                }
            } catch (err) {
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // ============================================================
        // LIVE LOCATION HANDLERS

        // startLiveLocation → begin a live-location session
        socket.on("startLiveLocation", async ({ chat_id, lat, lng, address, accuracy, duration_seconds, duration_minutes }) => {
            try {
                if (!chat_id || lat == null || lng == null) {
                    return socket.emit("errorEvent", { error: "chat_id, lat, and lng are required" });
                }

                const membership = await ChatParticipant.findOne({
                    where: { chat_id, user_id: me, is_left: false },
                });
                if (!membership) {
                    return socket.emit("errorEvent", { error: "You are not a participant of this chat" });
                }

                const blocked = await isDirectChatBlocked(chat_id, me);
                if (blocked) {
                    return socket.emit("errorEvent", { error: "You cannot message this user" });
                }

                const durationSecs = duration_minutes ? Number(duration_minutes) * 60 : (Number(duration_seconds) || 3600);
                const expiresAt = new Date(Date.now() + durationSecs * 1000);

                // Create the initial location message
                const contentPayload = JSON.stringify({
                    type: "live_location",
                    lat,
                    lng,
                    accuracy: accuracy ? Number(accuracy) : null,
                    address: address || "",
                    expires_at: expiresAt.toISOString(),
                    duration: durationSecs,
                });

                const message = await Message.create({
                    chat_id,
                    sender_id: me,
                    type: "LIVE_LOCATION",
                    content: contentPayload,
                    location_latitude: lat,
                    location_longitude: lng,
                    location_accuracy: accuracy ? Number(accuracy) : null,
                    location_address: address || null,
                    location_label: "Live location",
                    status: "SENT",
                });

                // Persist LiveLocation tracking record
                await LiveLocation.create({
                    message_id: message.id,
                    chat_id,
                    user_id: me,
                    latitude: lat,
                    longitude: lng,
                    accuracy: accuracy ? Number(accuracy) : null,
                    started_at: new Date(),
                    expires_at: expiresAt,
                    is_active: true,
                });

                const fullMessage = await Message.findByPk(message.id, {
                    include: [
                        { model: User, as: "sender", attributes: ["phone_number", "display_name", "avatar_url"] },
                        { model: MessageReaction, as: "reactions" },
                    ],
                });

                // Broadcast the initial message
                const allParticipants = await ChatParticipant.findAll({ where: { chat_id } });
                const messagePayload = fullMessage || message;
                io.to(`chat:${chat_id}`).emit("receiveMessage", messagePayload);
                allParticipants.forEach((p) => {
                    io.to(`user:${p.user_id}`).emit("receiveMessage", messagePayload);
                });

                // Mark as delivered if any other participant is online
                const otherOnline = allParticipants.some(
                    (p) => p.user_id !== me && onlineUsers.has(p.user_id) && onlineUsers.get(p.user_id).size > 0
                );
                if (otherOnline) {
                    await message.update({ status: "DELIVERED" });
                    const deliveredPayload = { chat_id, message_id: message.id, status: "DELIVERED" };
                    io.to(`chat:${chat_id}`).emit("messageDelivered", deliveredPayload);
                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit("messageDelivered", deliveredPayload);
                    });
                }

                // Register live location session
                const sessionKey = `${chat_id}:${me}`;

                // Clear any existing session for this user in this chat
                if (liveLocationSessions.has(sessionKey)) {
                    clearTimeout(liveLocationSessions.get(sessionKey).timer);
                }

                // Auto-expire after duration
                const expiryTimer = setTimeout(async () => {
                    liveLocationSessions.delete(sessionKey);
                    await LiveLocation.update(
                        { is_active: false },
                        { where: { message_id: message.id } }
                    );
                    io.to(`chat:${chat_id}`).emit("liveLocationStopped", {
                        chat_id,
                        message_id: message.id,
                        user_id: me,
                    });
                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit("liveLocationStopped", {
                            chat_id,
                            message_id: message.id,
                            user_id: me,
                        });
                    });
                }, durationSecs * 1000);

                liveLocationSessions.set(sessionKey, {
                    chat_id,
                    user_id: me,
                    message_id: message.id,
                    expires_at: expiresAt,
                    timer: expiryTimer,
                });

                // Confirm to sender
                socket.emit("liveLocationStarted", {
                    message_id: message.id,
                    chat_id,
                    expires_at: expiresAt.toISOString(),
                });

            } catch (err) {
                console.error("startLiveLocation error:", err);
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // updateLiveLocation → push new coordinates
        socket.on("updateLiveLocation", async ({ chat_id, message_id, lat, lng, accuracy, address }) => {
            try {
                if (!chat_id || !message_id || lat == null || lng == null) {
                    return socket.emit("errorEvent", { error: "chat_id, message_id, lat, and lng are required" });
                }

                const sessionKey = `${chat_id}:${me}`;
                const session = liveLocationSessions.get(sessionKey);

                // Only allow updates from session owner
                if (!session || session.message_id !== message_id) {
                    return; // Session expired or mismatch — silently ignore
                }

                // Update the message content and LiveLocation model with latest position
                const message = await Message.findByPk(message_id);
                if (!message) return;

                const currentContent = (() => {
                    try { return JSON.parse(message.content); } catch { return {}; }
                })();

                const updatedContent = JSON.stringify({
                    ...currentContent,
                    lat,
                    lng,
                    accuracy: accuracy ? Number(accuracy) : currentContent.accuracy,
                    address: address || currentContent.address || "",
                    last_updated: new Date().toISOString(),
                });

                await message.update({
                    content: updatedContent,
                    location_latitude: lat,
                    location_longitude: lng,
                    location_accuracy: accuracy ? Number(accuracy) : message.location_accuracy,
                    location_address: address || message.location_address || null,
                });

                await LiveLocation.update(
                    {
                        latitude: lat,
                        longitude: lng,
                        accuracy: accuracy ? Number(accuracy) : null,
                    },
                    { where: { message_id } }
                );

                const payload = {
                    chat_id,
                    message_id,
                    user_id: me,
                    lat,
                    lng,
                    accuracy: accuracy ? Number(accuracy) : null,
                    address: address || "",
                    last_updated: new Date().toISOString(),
                    expires_at: session.expires_at.toISOString(),
                };

                const allParticipants = await ChatParticipant.findAll({ where: { chat_id } });
                io.to(`chat:${chat_id}`).emit("liveLocationUpdate", payload);
                allParticipants.forEach((p) => {
                    io.to(`user:${p.user_id}`).emit("liveLocationUpdate", payload);
                });

            } catch (err) {
                console.error("updateLiveLocation error:", err);
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // stopLiveLocation → manually stop a live location session
        socket.on("stopLiveLocation", async ({ chat_id, message_id }) => {
            try {
                const sessionKey = `${chat_id}:${me}`;
                const session = liveLocationSessions.get(sessionKey);

                if (session) {
                    clearTimeout(session.timer);
                    liveLocationSessions.delete(sessionKey);

                    const targetMsgId = session.message_id || message_id;
                    await LiveLocation.update(
                        { is_active: false },
                        { where: { message_id: targetMsgId } }
                    );

                    const allParticipants = await ChatParticipant.findAll({ where: { chat_id } });
                    const payload = { chat_id, message_id: targetMsgId, user_id: me };
                    io.to(`chat:${chat_id}`).emit("liveLocationStopped", payload);
                    allParticipants.forEach((p) => {
                        io.to(`user:${p.user_id}`).emit("liveLocationStopped", payload);
                    });
                }
            } catch (err) {
                console.error("stopLiveLocation error:", err);
                socket.emit("errorEvent", { error: err.message });
            }
        });

        // disconnecting → fires while the socket is still in its rooms, so we can
        // clear any typing indicator left behind if the tab closes mid-type
        socket.on("disconnecting", () => {
            for (const room of socket.rooms) {
                if (room.startsWith("chat:")) {
                    const chat_id = room.split(":")[1];
                    socket.to(room).emit("stopTyping", { chat_id, userId: me });

                    // Stop any live location session for this chat
                    const sessionKey = `${chat_id}:${me}`;
                    const session = liveLocationSessions.get(sessionKey);
                    if (session) {
                        clearTimeout(session.timer);
                        liveLocationSessions.delete(sessionKey);
                        socket.to(room).emit("liveLocationStopped", {
                            chat_id,
                            message_id: session.message_id,
                            user_id: me,
                        });
                    }
                }
            }
        });


        // DISCONNECT → only flip offline once the user's last socket closes
        // ============================================================
        // Only mark offline / clean up calls when the user's LAST
        // active socket disconnects.
        socket.on("disconnect", async () => {
            try {
                // Always clean up group call for this socket on disconnect
                handleGroupCallDisconnect(io, socket, me);

                const sockets = onlineUsers.get(me);

                if (!sockets) {
                    return;
                }

                sockets.delete(socket.id);

                // User still has another tab/device connected
                if (sockets.size > 0) {
                    return;
                }

                onlineUsers.delete(me);

                // ====================================================
                // 1:1 CALL CLEANUP
                await handleCallDisconnect(io, me);

                // ====================================================
                // WHITEBOARD CLEANUP
                handleWhiteboardDisconnect(me);

                // ====================================================
                // PRESENCE
                const lastSeen = new Date();

                await User.update(
                    {
                        is_online: false,
                        last_seen: lastSeen,
                    },
                    {
                        where: { phone_number: me, },
                    }
                );

                // Find friends of `me`
                const friendRelations = await FriendRequest.findAll({
                    where: {
                        status: "accepted",
                        [Op.or]: [{ sender: me }, { receiver: me }],
                    },
                    attributes: ["sender", "receiver"],
                });

                const friendPhones = new Set(
                    friendRelations.map((fr) => (fr.sender === me ? fr.receiver : fr.sender))
                );

                // Emit to each friend's personal room with last_seen
                for (const friendPhone of friendPhones) {
                    io.to(`user:${friendPhone}`).emit("user_status_changed", {
                        userId: me,
                        is_online: false,
                        last_seen: lastSeen,
                        lastSeen,
                        isFriend: true,
                    });
                    io.to(`user:${friendPhone}`).emit("userOffline", {
                        userId: me,
                        is_online: false,
                        last_seen: lastSeen,
                        lastSeen,
                        isFriend: true,
                    });
                }

                // Broadcast to everyone else (non-friends) WITHOUT last_seen
                socket.broadcast.emit("user_status_changed", {
                    userId: me,
                    is_online: false,
                    last_seen: null,
                    lastSeen: null,
                    isFriend: false,
                });
                socket.broadcast.emit("userOffline", {
                    userId: me,
                    is_online: false,
                    last_seen: null,
                    lastSeen: null,
                    isFriend: false,
                });

            } catch (err) {
                console.error("disconnect handler error:", err.message);
            }
        });
    });

    return io;
}

function getIO() {

    if (!ioInstance) {
        throw new Error("Socket.IO has not been initialized");
    }

    return ioInstance;
}

module.exports = initSocket;
module.exports.getIO = getIO;