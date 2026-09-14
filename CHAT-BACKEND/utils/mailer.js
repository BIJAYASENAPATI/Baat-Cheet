const nodemailer = require("nodemailer");

// ============================================================
// MAIL CONFIGURATION
// ============================================================
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_APP_PASSWORD,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
});

async function verifyMailConnection() {
    if (!process.env.MAIL_USER || !process.env.MAIL_APP_PASSWORD) {
        throw new Error("MAIL_USER or MAIL_APP_PASSWORD is not set in environment.");
    }
    await transporter.verify();
    console.log("✅ Mail server connection verified");
}

function sendMailWithTimeout(mailOptions, timeoutMs = 10000) {
    if (!process.env.MAIL_USER || !process.env.MAIL_APP_PASSWORD) {
        return Promise.reject(
            new Error("Email service is not configured. Please set MAIL_USER and MAIL_APP_PASSWORD in Render environment variables.")
        );
    }

    return Promise.race([
        transporter.sendMail(mailOptions),
        new Promise((_, reject) =>
            setTimeout(
                () => reject(new Error("Email delivery timed out. Please verify Gmail App Password on Render.")),
                timeoutMs
            )
        ),
    ]);
}

// ============================================================
// PASSWORD RESET
// ============================================================
async function sendPasswordResetEmail(toEmail, resetLink) {
    const subject = "Reset your Baat-Cheet password";

    const text = `Baat-Cheet Password Reset
We received a request to reset your password.
Open the link below to reset your password: ${resetLink}

This password reset link expires in 30 minutes.
If you did not request a password reset, you can safely ignore this email.`.trim();

    await sendMailWithTimeout({
        from: process.env.MAIL_FROM || process.env.MAIL_USER,
        to: toEmail,
        subject,
        text,
    });
}

// ============================================================
// EMAIL VERIFICATION
// ============================================================
async function sendEmailVerificationEmail(toEmail, otp) {
    const subject = "Verify your Baat-Cheet email";

    const text = `Baat-Cheet Email Verification
Your verification code is: ${otp}

This code expires in 1 minute. If you did not create this account, you can ignore this email.`.trim();

    await sendMailWithTimeout({
        from: process.env.MAIL_FROM || process.env.MAIL_USER,
        to: toEmail,
        subject,
        text,
    });
}

module.exports = { sendPasswordResetEmail, sendEmailVerificationEmail, verifyMailConnection };