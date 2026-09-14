// ============================================================
// BREVO HTTPS TRANSACTIONAL EMAIL SERVICE
// Runs strictly over HTTPS (Port 443) - 100% compatible with Render Free
// No outbound SMTP ports (25, 465, 587) are used
// ============================================================

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

async function verifyMailConnection() {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.OTP_FROM_EMAIL;

    if (!apiKey) {
        console.warn("⚠️ [EMAIL] BREVO_API_KEY is not configured in environment variables. Please add BREVO_API_KEY and OTP_FROM_EMAIL in your Render dashboard.");
        return;
    }

    console.log(`✅ [EMAIL] Brevo HTTPS email service configured (Sender: ${senderEmail || "configured sender"})`);
}

/**
 * Send an email via Brevo HTTPS REST API
 */
async function sendViaBrevo({ toEmail, subject, htmlContent, textContent }) {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey || !apiKey.trim()) {
        throw new Error("BREVO_API_KEY is not configured in environment variables. Please set BREVO_API_KEY in Render dashboard.");
    }

    const senderEmail = process.env.OTP_FROM_EMAIL;
    if (!senderEmail || !senderEmail.trim()) {
        throw new Error("OTP_FROM_EMAIL is not configured in environment variables. Please set your verified sender email in Render dashboard.");
    }

    const senderName = process.env.OTP_FROM_NAME || "Baat Cheet";
    const cleanRecipient = String(toEmail || "").trim().toLowerCase();

    const payload = {
        sender: {
            name: senderName,
            email: senderEmail.trim(),
        },
        to: [
            {
                email: cleanRecipient,
            },
        ],
        subject: subject,
        htmlContent: htmlContent,
    };

    if (textContent) {
        payload.textContent = textContent;
    }

    const response = await fetch(BREVO_API_URL, {
        method: "POST",
        headers: {
            accept: "application/json",
            "api-key": apiKey.trim(),
            "content-type": "application/json",
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorBody = await response.text();
        console.error(
            "[EMAIL] Brevo send failed",
            response.status,
            errorBody
        );
        let parsedMessage = "";
        try {
            const parsed = JSON.parse(errorBody);
            parsedMessage = parsed.message || parsed.error || "";
        } catch {
            parsedMessage = errorBody;
        }
        throw new Error(parsedMessage || `Failed to send email via Brevo (HTTP ${response.status})`);
    }

    const result = await response.json();
    console.log(
        "[EMAIL] Email sent successfully via Brevo HTTPS",
        result.messageId
    );

    return result;
}

// ============================================================
// EMAIL VERIFICATION OTP
// ============================================================
async function sendEmailVerificationEmail(toEmail, otp) {
    const cleanRecipient = String(toEmail || "").trim().toLowerCase();
    const subject = "Your Baat Cheet verification code";

    const textContent = `Baat Cheet Email Verification
Your verification code is: ${otp}

This code will expire in 1 minute.
Enter this code on the verification page to activate your account.

Recipient: ${cleanRecipient}
If you did not request this, you can ignore this email.`.trim();

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <h2 style="color: #2563eb; margin-top: 0; text-align: center;">Baat Cheet Email Verification</h2>
        <p style="color: #475569; font-size: 15px; text-align: center;">Use the 6-digit code below to verify your account (<strong>${cleanRecipient}</strong>):</p>
        <div style="background: #f1f5f9; padding: 18px; border-radius: 10px; text-align: center; margin: 24px 0;">
          <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0f172a;">${otp}</span>
        </div>
        <p style="color: #64748b; font-size: 13px; text-align: center;">This code will expire in <strong>1 minute</strong>.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-bottom: 0;">Sent to ${cleanRecipient}. If you did not create a Baat Cheet account, you can safely ignore this email.</p>
      </div>
    `;

    return sendViaBrevo({
        toEmail: cleanRecipient,
        subject,
        htmlContent,
        textContent,
    });
}

// ============================================================
// PASSWORD RESET
// ============================================================
async function sendPasswordResetEmail(toEmail, resetLink) {
    const cleanRecipient = String(toEmail || "").trim().toLowerCase();
    const subject = "Reset your Baat Cheet password";

    const textContent = `Baat Cheet Password Reset
We received a request to reset your password.
Open the link below to reset your password: ${resetLink}

This password reset link expires in 30 minutes.
If you did not request a password reset, you can safely ignore this email.`.trim();

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <h2 style="color: #2563eb; margin-top: 0; text-align: center;">Baat Cheet Password Reset</h2>
        <p style="color: #475569; font-size: 15px;">We received a request to reset your password.</p>
        <p style="text-align: center; margin: 24px 0;">
          <a href="${resetLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
        </p>
        <p style="color: #64748b; font-size: 13px;">This link will expire in <strong>30 minutes</strong>.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `;

    return sendViaBrevo({
        toEmail: cleanRecipient,
        subject,
        htmlContent,
        textContent,
    });
}

module.exports = {
    sendPasswordResetEmail,
    sendEmailVerificationEmail,
    verifyMailConnection,
};