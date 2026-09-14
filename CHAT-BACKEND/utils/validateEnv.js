const criticalEnvVariables = [
    "DB_NAME",
    "DB_USER",
    "DB_HOST",
    "JWT_SECRET",
];

function validateEnv() {
    const missingCritical = criticalEnvVariables.filter(
        (name) => !process.env[name] || !process.env[name].trim()
    );

    if (missingCritical.length > 0) {
        throw new Error(
            `Missing required environment variables: ${missingCritical.join(", ")}`
        );
    }

    if (!process.env.BREVO_API_KEY || !process.env.BREVO_API_KEY.trim()) {
        console.warn("⚠️ Warning: BREVO_API_KEY is not set in environment. Please set BREVO_API_KEY in Render dashboard.");
    } else {
        console.log("✅ Brevo API key is configured");
    }

    if (!process.env.OTP_FROM_EMAIL || !process.env.OTP_FROM_EMAIL.trim()) {
        console.warn("⚠️ Warning: OTP_FROM_EMAIL is not set in environment. Please set your verified sender email in Render dashboard.");
    } else {
        console.log("✅ Sender email configured:", process.env.OTP_FROM_EMAIL);
    }

    console.log("✅ Core environment configuration validated");
}

module.exports = validateEnv;