const express = require("express");
const router = express.Router();
const db = require("../db/db");

const { FriendRequest, User, BlockedUser, Notification, Chat, ChatParticipant, Message, Sequelize } = db;
const { Op } = Sequelize;
const { strictLimiter, } = require("../middleware/rateLimiter");

const authN = require("../middleware/authN");
const validate = require("../middleware/validate");
const validators = require("../middleware/validators");
const { getIO } = require("../socket");
const { emitNewNotification } = require("../socket/notificationEvents");

router.use(authN);


// Check whether either user has blocked the other
async function isBlockedBetween(userA, userB) {
  const block = await BlockedUser.findOne({
    where: {
      [Op.or]: [
        { blocker: userA, blocked: userB },
        { blocker: userB, blocked: userA },
      ],
    },
  });

  return !!block;
}

// helper: does a pending or accepted relationship already exist between these two, in either direction?
async function findExistingRelation(userA, userB) {
  return FriendRequest.findOne({
    where: {
      status: { [Op.in]: ["pending", "accepted"] },
      [Op.or]: [
        { sender: userA, receiver: userB },
        { sender: userB, receiver: userA },
      ],
    },
  });
}

// POST /friend-request → send a friend request
router.post(
  "/",
  strictLimiter,
  [validators.userIdBody("receiver"), validate],
  async (req, res) => {
    try {
      const { receiver } = req.body;
      const sender = req.user.phone_number;

      // Cannot send to yourself
      if (sender === receiver) {
        return res
          .status(400)
          .json({ error: "You cannot send a friend request to yourself" });
      }

      // Receiver must exist
      const receiverUser = await User.findByPk(receiver);
      if (!receiverUser) {
        return res.status(404).json({ error: "Receiver user not found" });
      }

      // Check block in BOTH directions
      const blocked = await isBlockedBetween(sender, receiver);
      if (blocked) {
        return res
          .status(403)
          .json({
            error:
              "You cannot send a friend request to this user because one of you has blocked the other",
          });
      }

      // Check for existing pending or accepted relation
      const existing = await findExistingRelation(sender, receiver);
      if (existing) {
        const message =
          existing.status === "accepted"
            ? "You are already friends with this user"
            : existing.sender === sender
              ? "You already sent a pending friend request to this user"
              : "This user already sent you a pending friend request";
        return res.status(400).json({ error: message });
      }

      const request = await FriendRequest.create({
        sender,
        receiver,
        status: "pending",
      });

      try {
        const senderUser = await User.findByPk(sender);

        const notif = await Notification.create({
          user_id: receiver,
          type: "FRIEND_REQUEST",
          body: `${senderUser?.display_name || sender} sent you a friend request`,
          is_read: false,
        });

        try {
          const io = getIO();
          emitNewNotification(io, receiver, notif.toJSON ? notif.toJSON() : notif);
          io.to(`user:${receiver}`).emit("userUpdated", { userId: sender });
        } catch (sErr) {}

      } catch (notifyError) {
        console.error("FRIEND_REQUEST notification error:", notifyError.message);
      }

      res.status(201).json({ message: "Friend request sent", data: request, });
    } catch (error) {
      res.status(400).json({ error: error.message, });
    }
  });

// GET /friend-request?type=incoming|outgoing|all&status=pending
router.get("/", async (req, res) => {
  try {
    const me = req.user.phone_number;
    const { type = "all", status } = req.query;

    let where = {};

    if (status) {
      where.status = status;
    }

    if (type === "incoming") {
      where.receiver = me;
    } else if (type === "outgoing") {
      where.sender = me;
    } else {
      where[Op.or] = [{ sender: me }, { receiver: me }];
    }

    const requests = await FriendRequest.findAll({
      where,
      include: [
        { model: User, as: "senderUser", attributes: ["phone_number", "display_name", "avatar_url", "status_bio"] },
        { model: User, as: "receiverUser", attributes: ["phone_number", "display_name", "avatar_url", "status_bio"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.status(200).json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /friend-request/:id/accept → only the receiver can accept
router.put("/:id/accept", async (req, res) => {
  try {
    const request = await FriendRequest.findByPk(req.params.id);

    if (!request) {
      return res.status(404).json({ error: "Friend request not found", });
    }

    // Only receiver can accept
    if (request.receiver !== req.user.phone_number) {
      return res.status(403).json({ error: "Only the receiver can accept this request", });
    }

    // Only pending requests can be accepted
    if (request.status !== "pending") {
      return res.status(400).json({ error: `Request is already ${request.status}`, });
    }

    // Check block relationship in BOTH directions
    const blocked = await isBlockedBetween(
      request.sender,
      request.receiver
    );

    if (blocked) {
      return res.status(403).json({ error: "You cannot accept this friend request because one of you has blocked the other", });
    }

    // Accept request
    request.status = "accepted";
    await request.save();

    // Ensure direct chat exists between sender and receiver
    let directChatId = null;
    try {
      const participants = await ChatParticipant.findAll({
        where: { user_id: [request.sender, request.receiver] },
        attributes: ["chat_id", "user_id"],
      });

      const chatCounts = {};
      for (const p of participants) {
        chatCounts[p.chat_id] = (chatCounts[p.chat_id] || 0) + 1;
        if (chatCounts[p.chat_id] === 2) {
          directChatId = p.chat_id;
          break;
        }
      }

      if (!directChatId) {
        const newChat = await Chat.create({
          chat_type: "DIRECT",
          created_by: request.receiver,
        });

        await ChatParticipant.bulkCreate([
          {
            chat_id: newChat.id,
            user_id: request.sender,
            role: null,
            is_archived: false,
            is_pinned: false,
            is_muted: false,
            is_favourite: false,
            joined_at: new Date(),
          },
          {
            chat_id: newChat.id,
            user_id: request.receiver,
            role: null,
            is_archived: false,
            is_pinned: false,
            is_muted: false,
            is_favourite: false,
            joined_at: new Date(),
          },
        ]);
        directChatId = newChat.id;
      }

      // Check if chat has any message; if not, create initial system message
      if (directChatId) {
        const msgCount = await Message.count({ where: { chat_id: directChatId } });
        if (msgCount === 0) {
          const sysMsg = await Message.create({
            chat_id: directChatId,
            sender_id: request.receiver,
            type: "SYSTEM",
            content: JSON.stringify({
              action: "FRIEND_REQUEST_ACCEPTED",
              actor: request.receiver,
              target: request.sender,
            }),
            status: "SENT",
          });

          const fullMsg = await Message.findByPk(sysMsg.id, {
            include: [{ model: User, as: "sender", attributes: { exclude: ["password"] } }],
          });

          try {
            const io = getIO();
            if (io) {
              const msgPayload = fullMsg ? fullMsg.toJSON() : sysMsg.toJSON();
              io.to(`chat:${directChatId}`).emit("newMessage", { message: msgPayload });
              io.to(`user:${request.sender}`).emit("receiveMessage", msgPayload);
              io.to(`user:${request.receiver}`).emit("receiveMessage", msgPayload);
            }
          } catch (ioErr) {}
        }
      }
    } catch (chatErr) {
      console.error("Direct chat auto-creation error:", chatErr.message);
    }

    // Mark receiver's pending FRIEND_REQUEST notifications as read
    try {
      const senderUser = await User.findByPk(request.sender);
      const senderName = senderUser?.display_name || "";
      const senderPhone = request.sender;

      const unreadNotifs = await Notification.findAll({
        where: {
          user_id: request.receiver,
          type: "FRIEND_REQUEST",
          is_read: false,
        },
      });

      for (const notifItem of unreadNotifs) {
        const bodyText = notifItem.body || "";
        if (
          bodyText.includes(senderPhone) ||
          (senderName && bodyText.includes(senderName)) ||
          bodyText.toLowerCase().includes("friend request")
        ) {
          notifItem.is_read = true;
          await notifItem.save();
        }
      }
    } catch (notifErr) {
      console.error("Error marking friend request notification read:", notifErr.message);
    }

    try {
      const accepter = await User.findByPk(request.receiver);

      const notif = await Notification.create({
        user_id: request.sender,
        type: "FRIEND_REQUEST_ACCEPTED",
        body: `${accepter?.display_name || request.receiver} accepted your friend request`,
        is_read: false,
      });

      try {
        const io = getIO();
        emitNewNotification(io, request.sender, notif.toJSON ? notif.toJSON() : notif);
        io.to(`user:${request.sender}`).emit("userUpdated", { userId: request.receiver });
        io.to(`user:${request.receiver}`).emit("userUpdated", { userId: request.sender });
      } catch (sErr) {}

    } catch (notifyError) {
      console.error("FRIEND_REQUEST_ACCEPTED notification error:", notifyError.message);
    }

    res.status(200).json({ message: "Friend request accepted", data: request, });
  } catch (error) {
    console.error("Accept friend request error:", error);
    res.status(500).json({ error: error.message, });
  }
});

// PUT /friend-request/:id/reject → only the receiver can reject
router.put("/:id/reject", async (req, res) => {
  try {
    const request = await FriendRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ error: "Friend request not found" });

    if (request.receiver !== req.user.phone_number) {
      return res.status(403).json({ error: "Only the receiver can reject this request" });
    }
    if (request.status !== "pending") {
      return res.status(400).json({ error: `Request is already ${request.status}` });
    }

    request.status = "rejected";
    await request.save();

    // Mark receiver's pending FRIEND_REQUEST notifications as read
    try {
      const senderUser = await User.findByPk(request.sender);
      const senderName = senderUser?.display_name || "";
      const senderPhone = request.sender;

      const unreadNotifs = await Notification.findAll({
        where: {
          user_id: request.receiver,
          type: "FRIEND_REQUEST",
          is_read: false,
        },
      });

      for (const notifItem of unreadNotifs) {
        const bodyText = notifItem.body || "";
        if (
          bodyText.includes(senderPhone) ||
          (senderName && bodyText.includes(senderName)) ||
          bodyText.toLowerCase().includes("friend request")
        ) {
          notifItem.is_read = true;
          await notifItem.save();
        }
      }
      const io = getIO();
      io.to(`user:${request.sender}`).emit("userUpdated", { userId: request.receiver });
      io.to(`user:${request.receiver}`).emit("userUpdated", { userId: request.sender });
    } catch (nErr) {
      console.error("Error marking friend request notification read on reject:", nErr.message);
    }

    res.status(200).json({ message: "Friend request rejected", data: request });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /friend-request/:id
// - sender can cancel their own pending request
// - either party can delete an accepted request (i.e. unfriend)
router.delete("/:id", async (req, res) => {
  try {
    const me = req.user.phone_number;
    const request = await FriendRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ error: "Friend request not found" });

    const isSender = request.sender === me;
    const isReceiver = request.receiver === me;
    if (!isSender && !isReceiver) {
      return res.status(403).json({ error: "You are not part of this friend request" });
    }

    if (request.status === "pending" && !isSender) {
      return res.status(403).json({ error: "Only the sender can cancel a pending request" });
    }

    const sender = request.sender;
    const receiver = request.receiver;
    await request.destroy();

    try {
      const io = getIO();
      io.to(`user:${sender}`).emit("userUpdated", { userId: receiver });
      io.to(`user:${receiver}`).emit("userUpdated", { userId: sender });
    } catch (sErr) {}

    res.status(200).json({ message: request.status === "accepted" ? "Unfriended" : "Friend request removed", });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;