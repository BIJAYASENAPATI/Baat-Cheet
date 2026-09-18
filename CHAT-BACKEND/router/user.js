const express = require("express");
const router = express.Router();
const { User, FriendRequest, ChatParticipant, Sequelize } = require("../db/db");
const { Op } = Sequelize;
const authN = require("../middleware/authN");
const authZAdminOnly = require("../middleware/authz-AdminOnly");

router.use(authN);


// ============================================================
// PUBLIC PROFILE FIELDS
//
// These are the ONLY fields a non-friend can see.
// Enough to identify someone and send a friend request.
const PUBLIC_FIELDS = [
  "phone_number",
  "display_name",
  "avatar_url",
  "status_bio",
  "is_online",
];

// FRIEND PROFILE FIELDS
//
// Friends can additionally see last_seen timestamp.
const FRIEND_FIELDS = [
  ...PUBLIC_FIELDS,
  "last_seen",
];

// Helper: strip user object to only the allowed fields
function filterFields(user, fields) {
  const plain = user.toJSON ? user.toJSON() : { ...user };
  const filtered = {};

  for (const field of fields) {
    if (plain[field] !== undefined) {
      filtered[field] = plain[field];
    }
  }

  return filtered;
}

// Helper: check if two users are friends (accepted friend request)
async function areFriends(userA, userB) {
  const friendship = await FriendRequest.findOne({
    where: {
      status: "accepted",
      [Op.or]: [
        { sender: userA, receiver: userB },
        { sender: userB, receiver: userA },
      ],
    },
  });

  return !!friendship;
}


// ============================================================
// GET /profile or /users/profile → the logged-in user's own profile
router.get(["/profile", "/users/profile"], async (req, res) => {
  try {
    const user = await User.findByPk(req.user.phone_number);
    if (!user) return res.status(404).json({ error: "User not found" });

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /profile or /users/profile → update editable fields on your own profile
router.put(["/profile", "/users/profile"], async (req, res) => {
  try {
    const user = await User.findByPk(req.user.phone_number);
    if (!user) return res.status(404).json({ error: "User not found" });

    // only these fields are user-editable — phone_number, password,
    // system_role and is_online/last_seen are controlled elsewhere
    const { display_name, email, avatar_url, status_bio } = req.body;

    if (display_name !== undefined) user.display_name = display_name;
    if (email !== undefined) user.email = email;
    if (avatar_url !== undefined) user.avatar_url = avatar_url;
    if (status_bio !== undefined) user.status_bio = status_bio;

    await user.save();

    // Emit profile update only to users who share a chat with this user
    try {
      const { getIO } = require("../socket");
      const io = getIO();

      // Find all chats the user is part of
      const participations = await ChatParticipant.findAll({
        where: { user_id: user.phone_number },
        attributes: ["chat_id"],
      });

      const chatIds = participations.map((p) => p.chat_id);

      if (chatIds.length > 0) {
        // Find all other users who share those chats
        const coParticipants = await ChatParticipant.findAll({
          where: {
            chat_id: { [Op.in]: chatIds },
            user_id: { [Op.ne]: user.phone_number },
          },
          attributes: ["user_id"],
        });

        // Deduplicate and emit to each relevant user
        const uniqueUserIds = [...new Set(coParticipants.map((p) => p.user_id))];

        // Only send public profile fields in the emission
        const publicPayload = {
          userId: user.phone_number,
          phone_number: user.phone_number,
          display_name: user.display_name,
          avatar_url: user.avatar_url,
          status_bio: user.status_bio,
        };

        uniqueUserIds.forEach((uid) => {
          io.to(`user:${uid}`).emit("userUpdated", publicPayload);
        });

        // Also emit to the user themselves (for multi-device sync)
        io.to(`user:${user.phone_number}`).emit("userUpdated", {
          ...publicPayload,
          user: user.toJSON ? user.toJSON() : user,
        });
      }
    } catch (sErr) {
      console.warn("Socket emit error on profile update:", sErr.message);
    }

    res.status(200).json({ message: "Profile updated", user });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET /users/search?q=lok or ?name=lok → partial match on display_name, phone_number, or email
// registered before /user/:id so "search" is never swallowed as an :id
router.get("/users/search", async (req, res) => {
  try {
    const rawQuery = req.query.q || req.query.query || req.query.name || req.query.search || "";
    const term = String(rawQuery).trim();

    if (!term) {
      return res.status(200).json([]);
    }

    const lowerTerm = term.toLowerCase();

    const whereConditions = [
      {
        [Op.or]: [
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("display_name")),
            { [Op.like]: `%${lowerTerm}%` }
          ),
          { phone_number: { [Op.like]: `%${term}%` } },
          Sequelize.where(
            Sequelize.fn("LOWER", Sequelize.col("email")),
            { [Op.like]: `%${lowerTerm}%` }
          ),
        ],
      },
    ];

    const isAdmin = req.user?.system_role === "SYSTEM_ADMIN";

    if (!isAdmin) {
      // Never expose admin accounts in search results for regular users
      whereConditions.push({
        system_role: { [Op.ne]: "SYSTEM_ADMIN" },
      });
    }

    if (req.user?.phone_number) {
      whereConditions.push({
        phone_number: { [Op.ne]: req.user.phone_number },
      });
    }

    const users = await User.findAll({
      where: {
        [Op.and]: whereConditions,
      },
      limit: isAdmin ? 50 : 20,
    });

    if (isAdmin) {
      return res.status(200).json(users);
    }

    // Return only public fields — never expose email, system_role,
    // account_status, or other sensitive info in search results for regular users
    const safeResults = users.map((u) => filterFields(u, PUBLIC_FIELDS));

    res.status(200).json(safeResults);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /users → list all users (ADMIN ONLY)
//
// Regular users cannot enumerate all users in the system.
// This endpoint is only for admin dashboards.
router.get("/users", authZAdminOnly, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const offset = parseInt(req.query.offset) || 0;

    const users = await User.findAll({ limit, offset, order: [["display_name", "ASC"]] });

    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /user/:id → lookup a single user by phone_number
//
// Access is tiered:
//   - Admin       → full profile (minus defaultScope exclusions)
//   - Self        → full own profile
//   - Friend      → friend fields (name, avatar, bio, online, last_seen)
//   - Non-friend  → public fields only (name, avatar, bio)
//
// Admin accounts are always hidden from regular users.
router.get("/user/:id", async (req, res) => {
  try {
    const requesterId = req.user.phone_number;
    const targetId = req.params.id;

    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ error: "User not found" });

    // ── Admin requester → full profile ──
    if (req.user.system_role === "SYSTEM_ADMIN") {
      return res.status(200).json(user);
    }

    // ── Regular user trying to view an admin → blocked ──
    if (user.system_role === "SYSTEM_ADMIN") {
      return res.status(404).json({ error: "User not found" });
    }

    // ── Self → full own profile ──
    if (targetId === requesterId) {
      const plain = user.toJSON ? user.toJSON() : user;
      return res.status(200).json({ ...plain, is_friend: true });
    }

    // ── Friend → friend fields ──
    const friends = await areFriends(requesterId, targetId);

    if (friends) {
      return res.status(200).json({ ...filterFields(user, FRIEND_FIELDS), is_friend: true });
    }

    // ── Non-friend → public fields only ──
    return res.status(200).json({ ...filterFields(user, PUBLIC_FIELDS), is_friend: false });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;