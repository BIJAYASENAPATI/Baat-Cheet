const express = require("express");
const router = express.Router();

const { Chat, ChatParticipant, User, FriendRequest, Message, Sequelize, MessageReaction, BlockedUser, } = require("../db/db");

const { Op } = Sequelize;
const authN = require("../middleware/authN");

router.use(authN);


// ==================================================
// BLOCK CHECK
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


// ==================================================
// MESSAGE PRIVACY
// Hide deleted messages without deleting the DB row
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


// ==================================================
// PARTICIPANT PRIVACY
//
// This prevents one participant from discovering another
// participant's personal chat preferences.

async function getFriendPhoneNumbers(userId) {
  const friendships = await FriendRequest.findAll({
    where: {
      status: "accepted",
      [Op.or]: [{ sender: userId }, { receiver: userId }],
    },
    attributes: ["sender", "receiver"],
  });
  return new Set(
    friendships.map((f) => (f.sender === userId ? f.receiver : f.sender))
  );
}

async function maskParticipantPrivacy(chatInstance, requesterId, friendPhones = null) {
  const plain = chatInstance.toJSON ? chatInstance.toJSON() : chatInstance;

  if (Array.isArray(plain.participants)) {
    const friends = friendPhones || await getFriendPhoneNumbers(requesterId);

    plain.participants = plain.participants.map((participant) => {
      // Never expose another user's personal chat settings
      if (
        participant.phone_number !== requesterId && participant.ChatParticipant
      ) {
        const { role, joined_at } = participant.ChatParticipant;

        participant.ChatParticipant = { role, joined_at, };
      }

      const isSelf = participant.phone_number === requesterId;
      const isFriend = isSelf || friends.has(participant.phone_number);
      participant.is_friend = isFriend;
      if (!isFriend) {
        participant.last_seen = null;
      }

      return participant;
    });
  }

  return plain;
}

// ==================================================
// LAZY EXPIRY
//
// No cron job is required.
//
// Whenever the user reads their conversation list or a specific conversation, expired pin/mute settings  are automatically cleared.

async function expireStaleFlags(userId) {
  const now = new Date();


  // --------------------------------------------------
  // Expire pins
  await ChatParticipant.update(
    { is_pinned: false, pinned_until: null, },
    {
      where: {
        user_id: userId,
        is_pinned: true,
        pinned_until: {
          [Op.ne]: null, [Op.lt]: now,
        },
      },
    }
  );


  // --------------------------------------------------
  // Expire timed mutes
  await ChatParticipant.update(
    { is_muted: false, mute_until: null, },
    {
      where: {
        user_id: userId,
        is_muted: true,
        mute_until: {
          [Op.ne]: null, [Op.lt]: now,
        },
      },
    }
  );
}

// ==================================================
// FIND DIRECT CHAT

// A conversation is a DIRECT chat between exactly two users.

async function findDirectChatBetween(userA, userB) {
  const chats = await Chat.findAll({
    where: { chat_type: "DIRECT", },
    include: [
      {
        model: User,
        as: "participants",
        attributes: ["phone_number"],
      },
    ],
  });

  return (chats.find((chat) => {
    const ids = chat.participants.map((participant) => participant.phone_number);

    return (ids.length === 2 && ids.includes(userA) && ids.includes(userB));
  }) || null
  );
}


// ==================================================
// FIND SELF CHAT
// Notes-to-self / Message Yourself
async function findSelfChat(userId) {
  const chats = await Chat.findAll({
    where: { chat_type: "DIRECT", },
    include: [
      {
        model: User,
        as: "participants",
        attributes: ["phone_number"],
      },
    ],
  });

  return (chats.find((chat) => {
    const ids = chat.participants.map((participant) => participant.phone_number);

    return ids.length === 1 && ids[0] === userId;
  }) || null
  );
}


// ==================================================
// FRIENDSHIP CHECK
async function areFriends(userA, userB) {
  const friendship = await FriendRequest.findOne({
    where: {
      status: "accepted",
      [Op.or]: [
        { sender: userA, receiver: userB, },
        { sender: userB, receiver: userA, },
      ],
    },
  });

  return !!friendship;
}


// ==================================================
// POST /conversation
//
// Creates a DIRECT conversation or returns the
// existing conversation.
router.post("/", async (req, res) => {
  try {
    const me = req.user.phone_number;
    const { receiver } = req.body;

    if (!receiver) {
      return res.status(400).json({ error: "receiver is required", });
    }

    // ==================================================
    // MESSAGE YOURSELF

    if (receiver === me) {
      const existingSelf = await findSelfChat(me);

      if (existingSelf) {
        // Re-fetch the conversation with complete participant
        // information so the current user's private settings
        // are available.
        const fullExistingSelf = await Chat.findByPk(
          existingSelf.id, {
          include: [
            {
              model: User,
              as: "participants",
              attributes: { exclude: ["password"], },
            },
          ],
        }
        );

        return res.status(200).json({
          message: "Conversation already exists",
          conversation: await maskParticipantPrivacy(fullExistingSelf, me),
        });
      }

      const selfChat = await Chat.create({ chat_type: "DIRECT", created_by: me, });

      await ChatParticipant.create({
        chat_id: selfChat.id,
        user_id: me,
        role: null,
      });

      const fullSelfChat = await Chat.findByPk(
        selfChat.id, {
        include: [
          {
            model: User,
            as: "participants",
            attributes: { exclude: ["password"], },
          },
        ],
      }
      );

      return res.status(201).json({
        message: "Conversation created",
        conversation: await maskParticipantPrivacy(
          fullSelfChat, me
        ),
      });
    }

    // ==================================================
    // RECEIVER CHECK

    const receiverUser = await User.findByPk(receiver);

    if (!receiverUser) {
      return res.status(404).json({ error: "Receiver not found", });
    }

    // ==================================================
    // BLOCK CHECK

    const blocked = await isBlockedBetween(me, receiver);

    if (blocked) {
      return res.status(403).json({ error: "You cannot start a conversation with this user", });
    }

    // ==================================================
    // FRIENDSHIP CHECK

    const friends = await areFriends(me, receiver);

    if (!friends) {
      return res.status(403).json({ error: "You can only start a conversation with a friend", });
    }

    // ==================================================
    // EXISTING CONVERSATION

    const existing = await findDirectChatBetween(me, receiver);

    if (existing) {
      // Re-fetch with complete participant information
      // because findDirectChatBetween only selects
      // phone_number.
      const fullExisting = await Chat.findByPk(
        existing.id, {
        include: [
          {
            model: User,
            as: "participants",
            attributes: { exclude: ["password"], },
          },
        ],
      }
      );

      // Clean expired settings before returning them.
      await expireStaleFlags(me);

      return res.status(200).json({
        message: "Conversation already exists",
        conversation: await maskParticipantPrivacy(
          fullExisting, me
        ),
      });
    }


    // ==================================================
    // CREATE DIRECT CHAT
    const chat = await Chat.create({ chat_type: "DIRECT", created_by: me, });

    await ChatParticipant.bulkCreate([
      {
        chat_id: chat.id,
        user_id: me,
        role: null,
        is_archived: false,
        is_pinned: false,
        is_muted: false,
        is_favourite: false,
        joined_at: new Date(),
      },
      {
        chat_id: chat.id,
        user_id: receiver,
        role: null,
        is_archived: false,
        is_pinned: false,
        is_muted: false,
        is_favourite: false,
        joined_at: new Date(),
      },
    ]);

    const fullChat = await Chat.findByPk(
      chat.id, {
      include: [
        {
          model: User,
          as: "participants",
          attributes: { exclude: ["password"], },
        },
      ],
    }
    );

    return res.status(201).json({
      message: "Conversation created",
      conversation: maskParticipantPrivacy(
        fullChat, me
      ),
    });
  } catch (error) {
    console.error("POST /conversation error:", error);
    return res.status(400).json({ error: error.message, });
  }
});


// ==================================================
// GET ALL CONVERSATIONS
// ==================================================

// GET /conversation
// Returns all DIRECT conversations for the logged-in user.
// Returns an empty array if none exist.
// Query param: ?archived=true to show only archived conversations.
router.get("/", async (req, res) => {
  try {
    const me = req.user.phone_number;

    // Clean expired pin and mute settings for this user before fetching.
    await expireStaleFlags(me);

    const showArchived = req.query.archived === "true";

    // FETCH USER + DIRECT CONVERSATIONS
    const user = await User.findByPk(
      me, {
      include: [
        {
          model: Chat,
          as: "chats",
          where: { chat_type: "DIRECT", },

          required: false,

          // Only return the requested archive category
          through: {
            where: showArchived
              ? { is_archived: true }
              : { [Op.or]: [{ is_archived: false }, { is_archived: null }] },
          },

          include: [
            {
              model: User,
              as: "participants",

              attributes: { exclude: ["password"], },
            },
          ],
        },
      ],
    });

    // --------------------------------------------------
    // PRIVACY MASK
    //
    // Current user: sees their own mute/pin/archive state.
    // Other participant:  only role + joined_at.

    const friendPhones = await getFriendPhoneNumbers(me);
    const conversations = user ? await Promise.all(user.chats.map((chat) => maskParticipantPrivacy(chat, me, friendPhones))) : [];

    return res.status(200).json({ conversations, });
  } catch (error) {
    console.error("GET /conversation error:", error);

    return res.status(500).json({ error: error.message, });
  }
});


// ==================================================
// GET /conversation/:id
//
// Returns one DIRECT conversation.
//
// Also performs lazy expiry for the current user.
router.get("/:id", async (req, res) => {
  try {
    const me = req.user.phone_number;

    // --------------------------------------------------
    // LAZY EXPIRY

    await expireStaleFlags(me);

    // --------------------------------------------------
    // FIND CONVERSATION

    const chat = await Chat.findOne({
      where: {
        id: req.params.id,
        chat_type: "DIRECT",
      },

      include: [
        {
          model: User,
          as: "participants",

          attributes: { exclude: ["password"], },
        },
      ],
    });

    if (!chat) {
      return res.status(404).json({ error: "Conversation not found", });
    }

    // VERIFY MEMBERSHIP
    const ids = chat.participants.map((participant) => participant.phone_number);

    if (!ids.includes(me)) {
      return res.status(403).json({ error: "You are not part of this conversation", });
    }

    // PRIVACY MASK

    return res.status(200).json(await maskParticipantPrivacy(chat, me));
  } catch (error) {
    return res.status(500).json({ error: error.message, });
  }
});


// ==================================================
// GET /conversation/:id/messages
//
// Returns messages belonging to this conversation.
//
// No changes to mute/pin/archive privacy are required
// here because ChatParticipant is not returned.
router.get("/:id/messages", async (req, res) => {
  try {
    const conversationId = req.params.id;

    // ==================================================
    // VERIFY THIS IS A DIRECT CONVERSATION
    const conversation = await Chat.findOne({
      where: {
        id: conversationId,
        chat_type: "DIRECT",
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: "DIRECT conversation not found", });
    }

    // VERIFY USER IS A PARTICIPANT
    const member = await ChatParticipant.findOne({
      where: {
        chat_id: conversationId,
        user_id: req.user.phone_number,
      },
    });

    if (!member) {
      return res.status(403).json({ error: "You are not part of this conversation", });
    }

    // PAGINATION
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const offset = parseInt(req.query.offset) || 0;

    // --------------------------------------------------
    // FETCH MESSAGES
    const messages = await Message.findAll({
      where: { chat_id: conversationId, },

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
        },

        {
          model: MessageReaction,
          as: "reactions",

          include: [
            {
              model: User,
              attributes: ["phone_number", "display_name",],
            },
          ],
        },
      ],

      order: [["created_at", "ASC"],],

      limit,
      offset,
    });

    return res.status(200).json(messages.map(maskDeleted));
  } catch (error) {
    return res.status(500).json({ error: error.message, });
  }
});

module.exports = router;