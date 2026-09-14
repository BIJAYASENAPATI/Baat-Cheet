const nodemailer = require("nodemailer");
const dns = require("dns");

if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder("ipv4first");
}

// ============================================================
// MAIL CONFIGURATION
// ============================================================
const mailUser = process.env.MAIL_USER || "bijay9692323118@gmail.com";
const mailAppPassword = process.env.MAIL_APP_PASSWORD || "ucslnibhkpujokyx";
const mailFrom = process.env.MAIL_FROM || `Baat-Cheet <${mailUser}>`;

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    // CRITICAL FOR RENDER: Render Linux containers do NOT support IPv6 outbound routing.
    // Force IPv4 to prevent 'connect ENETUNREACH 2404:6800:4003:c0f::6d:465'
    family: 4,
    auth: {
        user: mailUser,
        pass: mailAppPassword,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
});

async function verifyMailConnection() {
    if (!mailUser || !mailAppPassword) {
        console.warn("⚠️ Mail credentials not configured. Email sending will be disabled.");
        return;
    }
    await transporter.verify();
    console.log("✅ Mail server connection verified for", mailUser);
}

function sendMailWithTimeout(mailOptions, timeoutMs = 15000) {
    const finalOptions = {
        from: mailOptions.from || mailFrom,
        ...mailOptions,
    };

    return Promise.race([
        transporter.sendMail(finalOptions),
        new Promise((_, reject) =>
            setTimeout(
                () => reject(new Error("Email delivery timed out after 15 seconds. Please check SMTP connectivity.")),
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
        to: toEmail,
        subject,
        text,
    });
}

// ============================================================
// EMAIL VERIFICATION
// ============================================================
async function sendEmailVerificationEmail(toEmail, otp) {
    const recipient = String(toEmail || "").trim().toLowerCase();
    const subject = `Baat-Cheet Verification Code: ${otp}`;

    const text = `Baat-Cheet Email Verification
Your verification code is: ${otp}

This code expires in 1 minute.
Enter this code on the verification page to activate your account.

Recipient: ${recipient}
If you did not request this, you can ignore this email.`.trim();

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <h2 style="color: #2563eb; margin-top: 0; text-align: center;">Baat-Cheet Email Verification</h2>
        <p style="color: #475569; font-size: 15px; text-align: center;">Use the 6-digit code below to verify your account (<strong>${recipient}</strong>):</p>
        <div style="background: #f1f5f9; padding: 18px; border-radius: 10px; text-align: center; margin: 24px 0;">
          <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0f172a;">${otp}</span>
        </div>
        <p style="color: #64748b; font-size: 13px; text-align: center;">This code will expire in <strong>1 minute</strong>.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-bottom: 0;">Sent to ${recipient}. If you did not create a Baat-Cheet account, you can safely ignore this email.</p>
      </div>
    `;

    console.log(`[SMTP] Sending verification code ${otp} to: ${recipient}`);

    const result = await sendMailWithTimeout({
        to: recipient,
        subject,
        text,
        html,
        priority: "high",
    });

    console.log(`[SMTP] Email successfully dispatched to ${recipient}. Accepted:`, result?.accepted);
    return result;
}

module.exports = { sendPasswordResetEmail, sendEmailVerificationEmail, verifyMailConnection };
