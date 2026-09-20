const express = require("express");
const router = express.Router();

const { PassThrough } = require("stream");
const path = require("path");
const { Chat, Message, MessageReaction, StarredMessage, User, ChatParticipant, Notification, BlockedUser, Sequelize, } = require("../db/db");
const { Op } = Sequelize;

const authN = require("../middleware/authN");
const uploadMedia = require("../middleware/uploadMedia");
const cloudinary = require("../config/cloudinary");
const { getIO } = require("../socket");

const { body, query, param } = require("express-validator");
const validate = require("../middleware/validate");
const validators = require("../middleware/validators");


// All routes below require a valid token
router.use(authN);


// Helper: check whether user belongs to chat (active or former)
async function isParticipant(chatId, userId) {
  const membership = await ChatParticipant.findOne({
    where: { chat_id: chatId, user_id: userId, },
  });

  return membership;
}

// Helper: check whether user is active in chat (has not left)
async function isActiveParticipant(chatId, userId) {
  const membership = await ChatParticipant.findOne({
    where: { chat_id: chatId, user_id: userId, is_left: false, },
  });

  return !!membership;
}


// Helper:
// Check whether a DIRECT chat is blocked.
//
// GROUP chats return false because blocking does not affect
// shared GROUP chats.
async function isDirectChatBlocked(chatId, userId) {
  const chat = await Chat.findByPk(chatId, {
    include: [
      {
        model: User, as: "participants", attributes: ["phone_number"],
      },
    ],
  });

  if (!chat) {
    return false;
  }

  // GROUP chats are unaffected by blocking
  if (chat.chat_type !== "DIRECT") {
    return false;
  }

  const participantIds = chat.participants.map((participant) => participant.phone_number);

  // Find the other person
  const otherUser = participantIds.find((id) => id !== userId);

  // No other user means self-chat
  if (!otherUser) {
    return false;
  }

  // Check block in either direction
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


// Helper: create notifications for offline users
// User.is_online is used as the REST source of truth.

async function createOfflineNotifications({
  chatId,
  messageId,
  senderId,
  senderName,
  mentions = [],
}) {
  const otherParticipants = await ChatParticipant.findAll({
    where: {
      chat_id: chatId,
      user_id: { [Op.ne]: senderId, },
    },

    include: [
      {
        model: User,
        attributes: ["phone_number", "display_name", "is_online",],
      },
    ],
  });

  const now = new Date();

  const notifyList = otherParticipants.filter((participant) => {
    const isMentioned = Array.isArray(mentions) && mentions.includes(participant.user_id);

    const isMuted = participant.is_muted === true &&
      (
        participant.mute_until === null || new Date(participant.mute_until) > now
      );

    // Mention overrides mute
    if (isMentioned) {
      return true;
    }

    // Normal message + muted = no notification
    if (isMuted) {
      return false;
    }

    return true;
  });

  if (notifyList.length === 0) {
    return;
  }

  const createdNotifs = await Notification.bulkCreate(
    notifyList.map((participant) => {
      const isMentioned = Array.isArray(mentions) && mentions.includes(participant.user_id);

      return {
        user_id: participant.user_id,
        type: "NEW_MESSAGE",
        chat_id: chatId,
        message_id: messageId,

        body: isMentioned
          ? `${senderName || senderId} mentioned you`
          : `New message from ${senderName || senderId}`,

        is_read: false,
        is_mention: isMentioned,
      };
    }),
    { returning: true }
  );

  try {
    const { getIO } = require("../socket");
    const { emitNewNotification } = require("../socket/notificationEvents");
    const io = getIO();
    if (Array.isArray(createdNotifs)) {
      createdNotifs.forEach((notif) => {
        const data = notif.toJSON ? notif.toJSON() : notif;
        emitNewNotification(io, data.user_id, data);
      });
    }
  } catch (err) {
    console.error("Failed to emit newNotification for REST message:", err.message);
  }
}


// Cloudinary upload helper
function uploadBufferToCloudinary(buffer, folder, mimetype) {
  return new Promise((resolve, reject) => {
    const resourceType = mimetype === "application/pdf" ? "raw" : "auto";

    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType, },
      (error, result) => {
        if (error) return reject(error);

        resolve(result);
      }
    );

    const bufferStream = new PassThrough();
    bufferStream.end(buffer);
    bufferStream.pipe(uploadStream);
  });
}


// Determine message type from MIME
// If the client sends application/octet-stream,
// fall back to the validated file extension.
function messageTypeFromFile(file) {

  const mimetype =
    (file.mimetype || "").toLowerCase();

  const extension =
    path.extname(file.originalname || "").toLowerCase();


  // Normal MIME detection
  if (mimetype.startsWith("image/")) {
    return "IMAGE";
  }

  if (mimetype.startsWith("video/")) {
    return "VIDEO";
  }

  if (mimetype.startsWith("audio/")) {
    return "AUDIO";
  }

  if (mimetype === "application/pdf") {
    return "DOCUMENT";
  }


  // Fallback for application/octet-stream

  if (
    [
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".webp",
    ].includes(extension)
  ) {
    return "IMAGE";
  }

  if (
    [
      ".mp4",
      ".mov",
      ".webm",
    ].includes(extension)
  ) {
    return "VIDEO";
  }

  if (
    [
      ".mp3",
      ".wav",
      ".ogg",
      ".m4a",
    ].includes(extension)
  ) {
    return "AUDIO";
  }

  return "DOCUMENT";
}


// Hide content of deleted messages
function maskDeleted(message) {
  const plain = message.toJSON ? message.toJSON() : message;

  if (plain.deleted_for_everyone) {
    plain.content = "This message was deleted.";
  }

  if (plain.repliedMessage?.deleted_for_everyone) {
    plain.repliedMessage.content = "This message was deleted.";
  }

  return plain;
}


// POST /api/messages/upload
// Send IMAGE / VIDEO / AUDIO / DOCUMENT
router.post("/upload", uploadMedia.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file provided", });
    }

    const { chat_id, reply_to_id, mentions, caption, content: reqContent } = req.body;
    const captionText = (caption || reqContent || "").trim();

    if (!chat_id) {
      return res.status(400).json({ error: "chat_id is required", });
    }

    // Check sender membership
    const allowed = await isActiveParticipant(
      chat_id, req.user.phone_number
    );

    if (!allowed) {
      return res.status(403).json({ error: "You can't send messages to this group because you're no longer a participant.", });
    }

    // Validate mentions
    let validMentions = [];

    try {
      validMentions = await validateMentions(
        chat_id, mentions
      );
    } catch (error) {
      return res.status(400).json({ error: error.message, });
    }

    // Block check for DIRECT chats
    const blocked = await isDirectChatBlocked(chat_id, req.user.phone_number);

    if (blocked) {
      return res.status(403).json({ error: "You cannot message this user", });
    }

    // Validate reply message
    if (reply_to_id) {
      const original = await Message.findOne({
        where: { id: reply_to_id, chat_id, },
      });

      if (!original) {
        return res.status(400).json({ error: "reply_to_id does not belong to this chat", });
      }
    }

    const type = messageTypeFromFile(req.file);

    // Upload file to Cloudinary
    const result = await uploadBufferToCloudinary(req.file.buffer, "chat-app/messages", req.file.mimetype);

    const finalContent = JSON.stringify({
      url: result.secure_url,
      caption: captionText || null,
      filename: req.file.originalname || null,
    });

    // Create message
    const message = await Message.create({
      chat_id,
      sender_id: req.user.phone_number,
      type,
      content: finalContent,
      status: "SENT",
      reply_to_id: reply_to_id || null,
      mentions: validMentions,
    });

    await Chat.update({ updated_at: new Date() }, { where: { id: chat_id } });


    // Create notification for offline recipients
    await createOfflineNotifications({
      chatId: chat_id,
      messageId: message.id,
      senderId: req.user.phone_number,
      senderName: req.user.display_name || req.user.phone_number,
      mentions: validMentions,
    });

    // Broadcast receiveMessage via Socket.IO
    try {
      const io = getIO();
      const fullMessage = await Message.findByPk(message.id, {
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["phone_number", "display_name", "avatar_url"],
          },
          {
            model: Message,
            as: "repliedMessage",
            include: [
              {
                model: User,
                as: "sender",
                attributes: ["phone_number", "display_name", "avatar_url"],
              },
            ],
          },
        ],
      });

      const allParticipants = await ChatParticipant.findAll({ where: { chat_id } });
      const msgPayload = fullMessage ? fullMessage.toJSON() : message.toJSON();
      io.to(`chat:${chat_id}`).emit("receiveMessage", msgPayload);
      allParticipants.forEach((p) => {
        io.to(`user:${p.user_id}`).emit("receiveMessage", msgPayload);
      });
    } catch (socketErr) {
      console.error("Failed to broadcast receiveMessage for uploaded media:", socketErr.message);
    }

    return res.status(201).json({ message: "File uploaded and sent", data: message, });

  } catch (error) {
    console.error("Upload message error:", error);
    return res.status(400).json({ error: error.message, });
  }
}
);


// POST /api/messages/location
// Send LOCATION message through REST
router.post("/location", async (req, res) => {
  try {
    const {
      chat_id,
      latitude,
      longitude,
      accuracy,
      address,
      label,
      reply_to_id,
    } = req.body;

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!chat_id || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({
        message: "chat_id, latitude and longitude are required",
      });
    }

    if (lat < -90 || lat > 90) {
      return res.status(400).json({
        message: "Invalid latitude",
      });
    }

    if (lng < -180 || lng > 180) {
      return res.status(400).json({
        message: "Invalid longitude",
      });
    }

    // Check sender membership
    const allowed = await isActiveParticipant(
      chat_id, req.user.phone_number
    );

    if (!allowed) {
      return res.status(403).json({
        error: "You can't send messages to this group because you're no longer a participant.",
      });
    }

    // Block check for DIRECT chats
    const blocked = await isDirectChatBlocked(
      chat_id, req.user.phone_number
    );

    if (blocked) {
      return res.status(403).json({ error: "You cannot message this user" });
    }

    // Validate reply message
    if (reply_to_id) {
      const original = await Message.findOne({
        where: { id: reply_to_id, chat_id },
      });

      if (!original) {
        return res.status(400).json({ error: "reply_to_id does not belong to this chat" });
      }
    }

    const contentPayload = JSON.stringify({
      type: "location",
      lat,
      lng,
      address: address || null,
      label: label || null,
      accuracy: accuracy ? Number(accuracy) : null,
    });

    // Create LOCATION message
    const message = await Message.create({
      chat_id,
      sender_id: req.user.phone_number,
      type: "LOCATION",
      content: contentPayload,
      location_latitude: lat,
      location_longitude: lng,
      location_accuracy: accuracy ? Number(accuracy) : null,
      location_address: address || null,
      location_label: label || null,
      status: "SENT",
      reply_to_id: reply_to_id || null,
    });

    await Chat.update({ updated_at: new Date() }, { where: { id: chat_id } });

    // Notification for offline recipients
    await createOfflineNotifications({
      chatId: chat_id,
      messageId: message.id,
      senderId: req.user.phone_number,
      senderName: req.user.display_name || req.user.phone_number,
    });

    // Broadcast receiveMessage via Socket.IO
    try {
      const io = getIO();
      const fullMessage = await Message.findByPk(message.id, {
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["phone_number", "display_name", "avatar_url"],
          },
          {
            model: Message,
            as: "repliedMessage",
            include: [
              {
                model: User,
                as: "sender",
                attributes: ["phone_number", "display_name", "avatar_url"],
              },
            ],
          },
        ],
      });

      const activeParticipants = await ChatParticipant.findAll({
        where: { chat_id, is_left: false },
      });
      const msgPayload = fullMessage ? fullMessage.toJSON() : message.toJSON();

      io.to(`chat:${chat_id}`).emit("receiveMessage", msgPayload);
      activeParticipants.forEach((p) => {
        io.to(`user:${p.user_id}`).emit("receiveMessage", msgPayload);
      });
    } catch (socketErr) {
      console.error("Failed to broadcast receiveMessage for location message:", socketErr.message);
    }

    return res.status(201).json({
      message: "Location message sent",
      data: message,
    });

  } catch (error) {
    console.error("Send location message error:", error);
    return res.status(500).json({ error: error.message });
  }
});


// POST /api/messages/poll
// Send a WhatsApp-style POLL message (strictly for GROUP chats)
router.post("/poll", async (req, res) => {
  try {
    const { chat_id, question, options, allow_multiple = true, reply_to_id } = req.body;

    if (!chat_id) {
      return res.status(400).json({ error: "chat_id is required" });
    }

    const chat = await Chat.findByPk(chat_id);
    if (!chat) {
      return res.status(404).json({ error: "Chat not found" });
    }

    // Strictly enforce group chats only
    if (chat.chat_type !== "GROUP") {
      return res.status(400).json({ error: "Polls can only be created in group chats" });
    }

    // Check sender membership
    const allowed = await isActiveParticipant(chat_id, req.user.phone_number);
    if (!allowed) {
      return res.status(403).json({
        error: "You can't send messages to this group because you're no longer a participant.",
      });
    }

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({ error: "Poll question is required" });
    }

    if (!Array.isArray(options)) {
      return res.status(400).json({ error: "Poll options must be an array" });
    }

    const cleanOptions = options
      .map((opt) => (typeof opt === "string" ? opt.trim() : typeof opt?.text === "string" ? opt.text.trim() : ""))
      .filter(Boolean);

    if (cleanOptions.length < 2) {
      return res.status(400).json({ error: "Poll must have at least 2 options" });
    }

    if (cleanOptions.length > 12) {
      return res.status(400).json({ error: "Poll cannot exceed 12 options" });
    }

    const formattedOptions = cleanOptions.map((optText, index) => ({
      id: index + 1,
      text: optText,
      voter_ids: [],
    }));

    const pollPayload = JSON.stringify({
      type: "poll",
      question: question.trim(),
      options: formattedOptions,
      allow_multiple: Boolean(allow_multiple),
      created_at: new Date().toISOString(),
    });

    const message = await Message.create({
      chat_id,
      sender_id: req.user.phone_number,
      type: "POLL",
      content: pollPayload,
      status: "SENT",
      reply_to_id: reply_to_id || null,
    });

    await Chat.update({ updated_at: new Date() }, { where: { id: chat_id } });

    // Notification for offline recipients
    await createOfflineNotifications({
      chatId: chat_id,
      messageId: message.id,
      senderId: req.user.phone_number,
      senderName: req.user.display_name || req.user.phone_number,
    });

    // Broadcast receiveMessage via Socket.IO
    try {
      const io = getIO();
      const fullMessage = await Message.findByPk(message.id, {
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["phone_number", "display_name", "avatar_url"],
          },
          {
            model: Message,
            as: "repliedMessage",
            include: [
              {
                model: User,
                as: "sender",
                attributes: ["phone_number", "display_name", "avatar_url"],
              },
            ],
          },
        ],
      });

      const activeParticipants = await ChatParticipant.findAll({
        where: { chat_id, is_left: false },
      });
      const msgPayload = fullMessage ? fullMessage.toJSON() : message.toJSON();

      io.to(`chat:${chat_id}`).emit("receiveMessage", msgPayload);
      activeParticipants.forEach((p) => {
        io.to(`user:${p.user_id}`).emit("receiveMessage", msgPayload);
      });
    } catch (socketErr) {
      console.error("Failed to broadcast receiveMessage for poll message:", socketErr.message);
    }

    return res.status(201).json({
      message: "Poll created successfully",
      data: message,
    });
  } catch (error) {
    console.error("Create poll error:", error);
    return res.status(500).json({ error: error.message });
  }
});


// POST /api/messages/:id/poll-vote
// Vote or toggle vote on an option in a poll
router.post("/:id/poll-vote", async (req, res) => {
  try {
    const messageId = req.params.id;
    const { option_id } = req.body;
    const userId = req.user.phone_number;

    if (option_id == null) {
      return res.status(400).json({ error: "option_id is required" });
    }

    const targetOptId = Number(option_id);
    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    // Check membership
    const allowed = await isActiveParticipant(message.chat_id, userId);
    if (!allowed) {
      return res.status(403).json({ error: "You are not an active member of this group" });
    }

    let pollData;
    try {
      pollData = typeof message.content === "string" ? JSON.parse(message.content) : message.content;
    } catch (e) {
      return res.status(400).json({ error: "Invalid poll content" });
    }

    if (!pollData || !Array.isArray(pollData.options)) {
      return res.status(400).json({ error: "Message is not a valid poll" });
    }

    const optExists = pollData.options.some((o) => Number(o.id) === targetOptId);
    if (!optExists) {
      return res.status(404).json({ error: "Option not found in this poll" });
    }

    const allowMultiple = Boolean(pollData.allow_multiple);

    pollData.options = pollData.options.map((opt) => {
      const isTarget = Number(opt.id) === targetOptId;
      const currentVoters = Array.isArray(opt.voter_ids) ? [...opt.voter_ids] : [];
      const alreadyVoted = currentVoters.includes(userId);

      if (isTarget) {
        if (alreadyVoted) {
          // Toggle off
          return { ...opt, voter_ids: currentVoters.filter((v) => v !== userId) };
        } else {
          // Vote
          return { ...opt, voter_ids: [...currentVoters, userId] };
        }
      } else {
        if (!allowMultiple && !alreadyVoted) {
          return opt;
        }
        if (!allowMultiple && alreadyVoted) {
          // In single choice, remove from all other options
          return { ...opt, voter_ids: currentVoters.filter((v) => v !== userId) };
        }
        return opt;
      }
    });

    message.content = JSON.stringify(pollData);
    await message.save();

    // Fetch full message to broadcast
    const fullMessage = await Message.findByPk(message.id, {
      include: [
        {
          model: User,
          as: "sender",
          attributes: ["phone_number", "display_name", "avatar_url"],
        },
        {
          model: Message,
          as: "repliedMessage",
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["phone_number", "display_name", "avatar_url"],
            },
          ],
        },
      ],
    });

    const msgPayload = fullMessage ? fullMessage.toJSON() : message.toJSON();

    try {
      const io = getIO();
      const activeParticipants = await ChatParticipant.findAll({
        where: { chat_id: message.chat_id, is_left: false },
      });

      io.to(`chat:${message.chat_id}`).emit("message_updated", msgPayload);
      io.to(`chat:${message.chat_id}`).emit("poll_updated", {
        chat_id: message.chat_id,
        message_id: message.id,
        poll: pollData,
        message: msgPayload,
      });

      activeParticipants.forEach((p) => {
        io.to(`user:${p.user_id}`).emit("message_updated", msgPayload);
      });
    } catch (socketErr) {
      console.error("Poll update socket broadcast error:", socketErr.message);
    }

    return res.status(200).json({
      message: "Vote recorded",
      data: msgPayload,
    });
  } catch (error) {
    console.error("Poll vote error:", error);
    return res.status(500).json({ error: error.message });
  }
});


// GET /api/messages/:id/poll-votes
// Get detailed breakdown of voters (display_name, avatar_url, phone_number) for each option
router.get("/:id/poll-votes", async (req, res) => {
  try {
    const messageId = req.params.id;
    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    let pollData;
    try {
      pollData = typeof message.content === "string" ? JSON.parse(message.content) : message.content;
    } catch {
      return res.status(400).json({ error: "Invalid poll content" });
    }

    if (!pollData || !Array.isArray(pollData.options)) {
      return res.status(400).json({ error: "Message is not a poll" });
    }

    // Collect all voter IDs
    const allVoterIds = Array.from(
      new Set(pollData.options.flatMap((o) => (Array.isArray(o.voter_ids) ? o.voter_ids : [])))
    );

    const voterUsers = await User.findAll({
      where: { phone_number: { [Op.in]: allVoterIds } },
      attributes: ["phone_number", "display_name", "avatar_url"],
    });

    const userMap = new Map(voterUsers.map((u) => [u.phone_number, u.toJSON()]));

    const enrichedOptions = pollData.options.map((opt) => {
      const voters = (opt.voter_ids || []).map((phone) => {
        const user = userMap.get(phone);
        return {
          phone_number: phone,
          display_name: user?.display_name || phone,
          avatar_url: user?.avatar_url || null,
        };
      });

      return {
        id: opt.id,
        text: opt.text,
        voters,
        vote_count: voters.length,
      };
    });

    return res.status(200).json({
      question: pollData.question,
      allow_multiple: pollData.allow_multiple,
      options: enrichedOptions,
      total_votes: allVoterIds.length,
    });
  } catch (error) {
    console.error("Get poll votes error:", error);
    return res.status(500).json({ error: error.message });
  }
});


// POST /api/messages
// Send TEXT message through REST
router.post("/",
  [
    validators.chatIdBody("chat_id"),
    validators.messageContent("content"),

    body("type")
      .optional()
      .isIn([
        "TEXT",
        "IMAGE",
        "VIDEO",
        "AUDIO",
        "DOCUMENT",
        "LOCATION",
      ])
      .withMessage("Invalid message type"),

    body("reply_to_id")
      .optional({ nullable: true })
      .isInt({ min: 1 })
      .withMessage(
        "reply_to_id must be a positive integer"
      ),

    validate,
  ], async (req, res) => {
    try {
      const {
        chat_id,
        type,
        content,
        reply_to_id,
        mentions,
        location_latitude,
        location_longitude,
        location_address,
        location_label,
        location_accuracy,
      } = req.body;

      // Check sender membership
      const allowed = await isActiveParticipant(
        chat_id, req.user.phone_number
      );

      if (!allowed) {
        return res.status(403).json({ error: "You can't send messages to this group because you're no longer a participant.", });
      }

      // Validate mentions
      let validMentions = [];

      try {
        validMentions = await validateMentions(
          chat_id, mentions
        );
      } catch (error) {
        return res.status(400).json({ error: error.message, });
      }

      // BLOCK CHECK
      // DIRECT → blocked = cannot send
      // GROUP  → blocking does not matter
      const blocked = await isDirectChatBlocked(
        chat_id, req.user.phone_number
      );

      if (blocked) {
        return res.status(403).json({ error: "You cannot message this user", });
      }

      // Validate reply message
      if (reply_to_id) {
        const original = await Message.findOne({
          where: { id: reply_to_id, chat_id, },
        });

        if (!original) {
          return res.status(400).json({ error: "reply_to_id does not belong to this chat", });
        }
      }

      // Extract location fields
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

      // Create message
      const message = await Message.create({
        chat_id,
        sender_id: req.user.phone_number,
        type: type || (locLat != null ? "LOCATION" : "TEXT"),
        content,
        location_latitude: locLat,
        location_longitude: locLng,
        location_address: locAddr,
        location_label: locLabel,
        location_accuracy: locAcc,
        status: "SENT",
        reply_to_id: reply_to_id || null,
        mentions: validMentions,
      });

      await Chat.update({ updated_at: new Date() }, { where: { id: chat_id } });

      // Notification for offline recipients
      await createOfflineNotifications({
        chatId: chat_id,
        messageId: message.id,
        senderId: req.user.phone_number,
        senderName: req.user.display_name || req.user.phone_number,
        mentions: validMentions,
      });

      // Broadcast receiveMessage via Socket.IO
      try {
        const io = getIO();
        const fullMessage = await Message.findByPk(message.id, {
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["phone_number", "display_name", "avatar_url"],
            },
            {
              model: Message,
              as: "repliedMessage",
              include: [
                {
                  model: User,
                  as: "sender",
                  attributes: ["phone_number", "display_name", "avatar_url"],
                },
              ],
            },
          ],
        });

        const activeParticipants = await ChatParticipant.findAll({ where: { chat_id, is_left: false } });
        const msgPayload = fullMessage ? fullMessage.toJSON() : message.toJSON();

        io.to(`chat:${chat_id}`).emit("receiveMessage", msgPayload);
        activeParticipants.forEach((p) => {
          io.to(`user:${p.user_id}`).emit("receiveMessage", msgPayload);
        });
      } catch (socketErr) {
        console.error("Failed to broadcast receiveMessage for REST message:", socketErr.message);
      }

      return res.status(201).json({ message: "Message sent", data: message, });

    } catch (error) {
      console.error("Send message error:", error);
      return res.status(400).json({ error: error.message, });
    }
  });


// Get messages for a chat
router.get("/",
  [
    query("chat_id")
      .isInt({ min: 1 })
      .withMessage(
        "chat_id must be a positive integer"
      ),

    query("limit")
      .optional()
      .isInt({
        min: 1,
        max: 500,
      })
      .withMessage(
        "limit must be between 1 and 500"
      ),

    query("offset")
      .optional()
      .isInt({ min: 0 })
      .withMessage(
        "offset must be 0 or greater"
      ),

    validate,
  ], async (req, res) => {
    try {
      const { chat_id } = req.query;

      const membership = await isParticipant(chat_id, req.user.phone_number);

      if (!membership) {
        return res.status(403).json({ error: "You are not a participant of this chat", });
      }

      const limit = Math.min(parseInt(req.query.limit) || 50, 500);
      const offset = parseInt(req.query.offset) || 0;

      const clearedThrough = membership.cleared_through_message_id != null ? Number(membership.cleared_through_message_id) : 0;

      let whereClause = { chat_id };
      if (clearedThrough > 0) {
        whereClause.id = { [Sequelize.Op.gt]: clearedThrough };
      }
      if (membership.is_left && membership.left_at) {
        whereClause.created_at = { [Sequelize.Op.lte]: membership.left_at };
      }

      const messages = await Message.findAll({
        where: whereClause,

        include: [
          {
            model: User,
            as: "sender",
            attributes: ["phone_number", "display_name", "avatar_url",],
          },

          { model: Message, as: "repliedMessage", },

          {
            model: MessageReaction,
            as: "reactions",
            include: [
              { model: User, attributes: ["phone_number", "display_name",], },
            ],
          },
        ],

        order: [["created_at", "DESC"],],
        limit, offset,
      });

      // Query StarredMessage specifically for the retrieved messages for this user
      const msgIds = messages.map((m) => m.id);
      let userStarredEntries = [];
      if (msgIds.length > 0) {
        try {
          userStarredEntries = await StarredMessage.findAll({
            where: {
              user_id: req.user.phone_number,
              message_id: { [Sequelize.Op.in]: msgIds },
            },
            attributes: ["message_id"],
          });
        } catch (err) {
          console.warn("StarredMessage query warning:", err.message);
        }
      }
      const starredMsgIds = new Set(userStarredEntries.map((s) => Number(s.message_id)));

      // Collect unique system user phone numbers to enrich system messages
      const systemPhoneNumbers = new Set();
      messages.forEach((m) => {
        if (m.type === "SYSTEM" && typeof m.content === "string") {
          try {
            const data = JSON.parse(m.content);
            if (data.actor) systemPhoneNumbers.add(data.actor);
            if (data.target) systemPhoneNumbers.add(data.target);
          } catch (e) {}
        }
      });

      let userNameMap = {};
      if (systemPhoneNumbers.size > 0) {
        const users = await User.findAll({
          where: { phone_number: Array.from(systemPhoneNumbers) },
          attributes: ["phone_number", "display_name"],
        });
        users.forEach((u) => {
          userNameMap[u.phone_number] = u.display_name || u.phone_number;
        });
      }

      const formatted = messages.map((m) => {
        const plain = maskDeleted(m);
        plain.is_starred = starredMsgIds.has(Number(m.id));

        // Mask reply context if the referenced message is before/at user's clear boundary
        if (clearedThrough > 0 && plain.repliedMessage) {
          if (Number(plain.repliedMessage.id) <= clearedThrough) {
            plain.repliedMessage = {
              id: plain.repliedMessage.id,
              content: "Original message unavailable",
              type: "TEXT",
              sender_id: plain.repliedMessage.sender_id,
              is_unavailable: true,
            };
          }
        }

        if (plain.type === "SYSTEM" && typeof plain.content === "string") {
          try {
            const data = JSON.parse(plain.content);
            let updated = false;
            if (data.actor && !data.actor_name && userNameMap[data.actor]) {
              data.actor_name = userNameMap[data.actor];
              updated = true;
            }
            if (data.target && !data.target_name && userNameMap[data.target]) {
              data.target_name = userNameMap[data.target];
              updated = true;
            }
            if (updated) {
              plain.content = JSON.stringify(data);
            }
          } catch (e) {}
        }

        return plain;
      });

      res.status(200).json(formatted);

    } catch (error) {
      res.status(500).json({ error: error.message, });
    }
  });


// GET /api/messages/:id
router.get("/:id",
  [
    validators.idParam("id"),
    validate,
  ], async (req, res) => {
    try {
      const message = await Message.findByPk(req.params.id,
        {
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["phone_number", "display_name", "avatar_url",],
            },

            { model: Message, as: "repliedMessage", },

            {
              model: MessageReaction,
              as: "reactions",
              include: [
                { model: User, attributes: ["phone_number", "display_name",], },
              ],
            },
          ],
        }
      );

      if (!message) {
        return res.status(404).json({ error: "Message not found", });
      }

      const allowed = await isParticipant(message.chat_id, req.user.phone_number);

      if (!allowed) {
        return res.status(403).json({ error: "You are not a participant of this chat", });
      }

      if (allowed.cleared_through_message_id && Number(message.id) <= Number(allowed.cleared_through_message_id)) {
        return res.status(404).json({ error: "Message not found" });
      }

      res.status(200).json(maskDeleted(message));

    } catch (error) {
      res.status(500).json({ error: error.message, });
    }
  });


// PATCH /api/messages/:id/status
router.patch("/:id/status",
  [
    validators.idParam("id"),

    body("status")
      .isIn([
        "SENT",
        "DELIVERED",
        "READ",
      ])
      .withMessage("Invalid status"),

    validate,
  ], async (req, res) => {
    try {
      const { status } = req.body;

      const message = await Message.findByPk(req.params.id);

      if (!message) {
        return res.status(404).json({ error: "Message not found", });
      }

      const allowed = await isParticipant(message.chat_id, req.user.phone_number);

      if (!allowed) {
        return res.status(403).json({ error: "You are not a participant of this chat", });
      }

      message.status = status;
      await message.save();
      res.status(200).json({ message: "Status updated", data: message, });

    } catch (error) {
      res.status(500).json({ error: error.message, });
    }
  });


// DELETE /api/messages/:id
router.delete("/:id",
  [
    validators.idParam("id"),
    validate,
  ], async (req, res) => {
    try {
      const message = await Message.findByPk(req.params.id);

      if (!message) {
        return res.status(404).json({ error: "Message not found", });
      }

      const isOwner = message.sender_id === req.user.phone_number;

      if (
        !isOwner && req.user.system_role !== "SYSTEM_ADMIN"
      ) {
        return res.status(403).json({ error: "You can only delete your own messages", });
      }

      if (message.deleted_for_everyone) {
        return res.status(200).json({ message: "Message already deleted", data: maskDeleted(message), });
      }

      message.deleted_for_everyone = true;
      await message.save();

      res.status(200).json({ message: "Message deleted for everyone", data: maskDeleted(message), });

    } catch (error) {
      res.status(500).json({ error: error.message, });
    }
  });


// POST /api/messages/:id/react
router.post("/:id/react",
  [
    validators.idParam("id"),

    body("emoji")
      .trim()
      .notEmpty()
      .withMessage("emoji is required"),

    validate,
  ], async (req, res) => {
    try {
      const { emoji } = req.body;

      const message = await Message.findByPk(req.params.id);

      if (!message) {
        return res.status(404).json({ error: "Message not found", });
      }

      const allowed = await isParticipant(message.chat_id, req.user.phone_number);

      if (!allowed) {
        return res.status(403).json({ error: "You are not a participant of this chat", });
      }

      const [reaction] = await MessageReaction.upsert({
        message_id: message.id,
        user_id: req.user.phone_number,
        emoji,
      });

      res.status(200).json({ message: "Reaction saved", data: reaction, });

    } catch (error) {
      res.status(400).json({ error: error.message, });
    }
  }
);

// DELETE /api/messages/:id/react
router.delete("/:id/react",
  [
    validators.idParam("id"),
    validate,
  ], async (req, res) => {
    try {
      const message = await Message.findByPk(req.params.id);

      if (!message) {
        return res.status(404).json({ error: "Message not found", });
      }

      const allowed = await isParticipant(message.chat_id, req.user.phone_number);

      if (!allowed) {
        return res.status(403).json({ error: "You are not a participant of this chat", });
      }

      const deleted = await MessageReaction.destroy({
        where: {
          message_id: message.id,
          user_id: req.user.phone_number,
        },
      });

      if (!deleted) {
        return res.status(404).json({ error: "You haven't reacted to this message", });
      }

      res.status(200).json({ message: "Reaction removed", });

    } catch (error) {
      res.status(500).json({ error: error.message, });
    }
  }
);

// --------------------------------------------------
// VALIDATE MENTIONS
// Mentions must contain valid users who are participants
// of the same chat.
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

  // Remove duplicate users
  const uniqueMentions = [...new Set(mentions)];

  const participants = await ChatParticipant.findAll({
    where: {
      chat_id: chatId,
      user_id: {
        [Op.in]: uniqueMentions,
      },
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
    throw new Error(
      `Invalid mention user(s): ${invalidMentions.join(", ")}`
    );
  }

  return uniqueMentions;
}

// POST /api/messages/:id/star
// Toggle star message status for current user
router.post("/:id/star", validators.idParam("id"), validate, async (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    const userId = req.user.phone_number;

    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    const isCall =
      message.type === "CALL" ||
      message.message_type === "CALL" ||
      (message.type === "TEXT" && typeof message.content === "string" && message.content.startsWith('{"callType"'));
    const isSystem = message.type === "SYSTEM" || message.message_type === "SYSTEM";
    if (isCall || isSystem || message.deleted_for_everyone) {
      return res.status(400).json({ error: "Deleted messages, call logs and system messages cannot be starred" });
    }

    const allowed = await isParticipant(message.chat_id, userId);
    if (!allowed) {
      return res.status(403).json({ error: "You are not a participant of this chat" });
    }

    const { action } = req.body || {};
    const existing = await StarredMessage.findOne({
      where: { user_id: userId, message_id: messageId },
    });

    let is_starred = false;
    if (action === "star") {
      if (!existing) {
        await StarredMessage.create({
          user_id: userId,
          message_id: messageId,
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
          user_id: userId,
          message_id: messageId,
          chat_id: message.chat_id,
        });
        is_starred = true;
      }
    }

    try {
      const io = getIO();
      io.to(`chat:${message.chat_id}`).emit("messageStarUpdated", {
        chat_id: message.chat_id,
        message_id: messageId,
        userId,
        is_starred,
      });
    } catch (e) {
      // socket broadcast error ignored
    }

    return res.status(200).json({
      message: is_starred ? "Message starred" : "Message unstarred",
      data: { message_id: messageId, chat_id: message.chat_id, is_starred },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/messages/batch-star
// Star or unstar multiple messages at once
router.post("/batch-star", async (req, res) => {
  try {
    const userId = req.user.phone_number;
    const { message_ids, action = "toggle", chat_id } = req.body;

    if (!Array.isArray(message_ids) || message_ids.length === 0) {
      return res.status(400).json({ error: "message_ids must be a non-empty array" });
    }

    const messages = await Message.findAll({
      where: { id: { [Op.in]: message_ids } },
      attributes: ["id", "chat_id", "type", "content", "deleted_for_everyone"],
    });

    if (messages.length === 0) {
      return res.status(404).json({ error: "No messages found" });
    }

    // Filter out call messages, system messages & deleted messages
    const eligibleMessages = messages.filter((m) => {
      const isCall =
        m.type === "CALL" ||
        m.message_type === "CALL" ||
        (m.type === "TEXT" && typeof m.content === "string" && m.content.startsWith('{"callType"'));
      const isSystem = m.type === "SYSTEM" || m.message_type === "SYSTEM";
      return !isCall && !isSystem && !m.deleted_for_everyone;
    });

    if (eligibleMessages.length === 0) {
      return res.status(400).json({ error: "Deleted messages, call logs and system messages cannot be starred" });
    }

    const eligibleIds = eligibleMessages.map((m) => m.id);

    // Verify user is participant in all respective chats
    const chatIds = Array.from(new Set(eligibleMessages.map((m) => m.chat_id)));
    for (const cId of chatIds) {
      const allowed = await isParticipant(cId, userId);
      if (!allowed) {
        return res.status(403).json({ error: `You are not a participant of chat ${cId}` });
      }
    }

    const existingStarred = await StarredMessage.findAll({
      where: {
        user_id: userId,
        message_id: { [Op.in]: eligibleIds },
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
            user_id: userId,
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
          user_id: userId,
          message_id: { [Op.in]: eligibleIds },
        },
      });
      for (const id of eligibleIds) {
        updates[id] = false;
      }
    }

    try {
      const io = getIO();
      for (const cId of chatIds) {
        io.to(`chat:${cId}`).emit("messageBatchStarUpdated", {
          chat_id: cId,
          userId,
          updates,
          is_starred: shouldStar,
        });
      }
    } catch (e) {}

    return res.status(200).json({
      message: shouldStar ? "Messages starred" : "Messages unstarred",
      data: { updates, is_starred: shouldStar },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/messages/starred/all
// Fetch all starred messages for the current user
router.get("/starred/all", async (req, res) => {
  try {
    const userId = req.user.phone_number;
    const starredEntries = await StarredMessage.findAll({
      where: { user_id: userId },
      include: [
        {
          model: Message,
          as: "message",
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["phone_number", "display_name", "avatar_url"],
            },
          ],
        },
        {
          model: Chat,
          as: "chat",
        },
      ],
      order: [["created_at", "DESC"]],
    });

    const myMemberships = await ChatParticipant.findAll({
      where: { user_id: userId },
      attributes: ["chat_id", "cleared_through_message_id"],
    });
    const clearedMap = new Map();
    myMemberships.forEach((m) => {
      if (m.cleared_through_message_id) {
        clearedMap.set(m.chat_id, Number(m.cleared_through_message_id));
      }
    });

    const visibleEntries = starredEntries.filter((entry) => {
      const boundary = clearedMap.get(entry.chat_id);
      if (boundary && Number(entry.message_id) <= boundary) {
        return false;
      }
      return true;
    });

    const formatted = visibleEntries.map((entry) => {
      const plainMsg = entry.message ? (entry.message.toJSON ? entry.message.toJSON() : entry.message) : {};
      return {
        ...plainMsg,
        is_starred: true,
        starred_at: entry.created_at,
        chat: entry.chat,
      };
    });

    return res.status(200).json(formatted);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;