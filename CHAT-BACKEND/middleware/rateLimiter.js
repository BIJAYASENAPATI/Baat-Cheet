const rateLimit = require("express-rate-limit");

// Helper to skip localhost/dev requests from strict rate limiting
const isLocalhost = (req) => {
    const ip = req.ip || req.connection?.remoteAddress || "";
    return (
        ip === "127.0.0.1" ||
        ip === "::1" ||
        ip === "::ffff:127.0.0.1" ||
        ip.startsWith("192.168.") ||
        process.env.NODE_ENV === "development"
    );
};

// ============================================================
// GENERAL API RATE LIMIT
// 10,000 requests per 15 minutes per client IP.

const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000,
    skip: isLocalhost,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
});


// ============================================================
// STRICT RATE LIMIT
// For: signup login friend requests
// 500 requests / 15 minutes.

const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    skip: isLocalhost,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
});


const verifyEmailOtpLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,

    message: { error: "Too many OTP verification requests. Please try again later.", },
});


const resendEmailOtpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,

    message: { error: "Too many OTP resend requests. Please try again later.", },
});


module.exports = { generalLimiter, strictLimiter, verifyEmailOtpLimiter, resendEmailOtpLimiter, };