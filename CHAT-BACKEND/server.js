require("dotenv").config();

const dns = require("dns");
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder("ipv4first");
}

process.on("uncaughtException", (err) => {
  console.error("❌ UNCAUGHT EXCEPTION:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ UNHANDLED REJECTION:", reason);
});

const validateEnv = require("./utils/validateEnv");
const { verifyMailConnection, } = require("./utils/mailer");
validateEnv();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const http = require("http");
const { generalLimiter, } = require("./middleware/rateLimiter");

const app = express();

// CORS
const configuredFrontendUrls = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "https://baat-cheet-frontend-one.vercel.app",
  ...configuredFrontendUrls,
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const isLocalNetwork = /^http:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin);
      const isVercel = /\.vercel\.app$/.test(origin);
      if (allowedOrigins.includes(origin) || isLocalNetwork || isVercel) {
        callback(null, true);
      } else {
        callback(new Error(`Not allowed by CORS: ${origin}`));
      }
    },
    credentials: true,
  })
);

// HELMET
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json());

// PUBLIC HEALTH CHECK — keep before rate limiter
app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    status: "ok",
    message: "Baat-Cheet backend is running",
  });
});

app.use(generalLimiter);


// Connect to MySQL via Sequelize (also loads models + associations)
require("./db/db");

// ROUTES
const authRoutes = require("./router/auth-user");
const chatRoutes = require("./router/chat");
const messageRoutes = require("./router/message");
const userRoutes = require("./router/user");
const uploadRoutes = require("./router/upload");
const friendRequestRoutes = require("./router/friend-request");
const conversationRoutes = require("./router/Conversation");
const forwardRoutes = require("./router/forward");
const notificationRoutes = require("./router/notification");
const blockRoutes = require("./router/block");
const callRoutes = require("./router/call");
const reportRouter = require("./router/report");
const adminReportRouter = require("./router/admin-report");
const adminModerationRouter = require("./router/admin-moderation");
const adminAuditRouter = require("./router/admin-audit");
const warningRouter = require("./router/warning");
const contactRoutes = require("./router/contact");
const locationRoutes = require("./router/location");
const adminSettingsRouter = require("./router/admin-settings");
const maintenanceCheck = require("./middleware/maintenanceCheck");


// PUBLIC HEALTH ROUTE
app.get("/", (req, res) => {
  res.json({ status: "ok", message: "Chat app API is running", });
});


// SYSTEM & ADMIN SETTINGS ROUTE
app.use("/api", adminSettingsRouter);              // /api/system/status, /api/admin/settings
app.use("/", adminSettingsRouter);                 // /system/status, /admin/settings

// API ROUTES
app.use("/auth", authRoutes);              // /auth/signup, /auth/login
app.use("/api/chats", maintenanceCheck, chatRoutes);         // /api/chats, /api/chats/:id
app.use("/api/messages", maintenanceCheck, messageRoutes);   // /api/messages
app.use("/api/location", maintenanceCheck, locationRoutes);  // /api/location/reverse-geocode
app.use("/upload", maintenanceCheck, uploadRoutes);          // /upload/profile
app.use("/friend-request", maintenanceCheck, friendRequestRoutes);
app.use("/conversation", maintenanceCheck, conversationRoutes);
app.use("/forward", maintenanceCheck, forwardRoutes);
app.use("/notifications", maintenanceCheck, notificationRoutes);
app.use("/block", maintenanceCheck, blockRoutes);
app.use("/api/calls", maintenanceCheck, callRoutes);
app.use("/api/contacts", maintenanceCheck, contactRoutes);
app.use("/", userRoutes);
app.use("/reports", reportRouter);
app.use("/admin/reports", adminReportRouter);
app.use("/admin/audit-logs", adminAuditRouter);
app.use("/admin", adminModerationRouter);
app.use("/warnings", warningRouter);


// MULTER / GENERAL ERROR HANDLER
app.use((err, req, res, next) => {

  // Multer errors
  if (err instanceof multer.MulterError) {

    // File exceeds 50 MB
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File too large. Maximum allowed size is 50 MB." });
    }
    return res.status(400).json({ error: err.message });
  }

  // Custom errors from uploadMedia.js
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});


const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
const initSocket = require("./socket");

initSocket(server);

// server.listen(PORT, () => {
//   console.log(`🚀 Server (HTTP + Socket.IO) is running on http://localhost:${PORT}`);
// });



// ============================================================
// START SERVER
async function startServer() {
  try {
    server.listen(PORT, "0.0.0.0", () => {
      console.log( `🚀 Server (HTTP + Socket.IO) is running on port ${PORT}` );
    });

    try {
      await verifyMailConnection();
      console.log("✅ Mail server connection verified");
    } catch (mailError) {
      console.warn( "⚠️ Mail server verification failed:", mailError.message );
    }

  } catch (error) {
    console.error("❌ Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();