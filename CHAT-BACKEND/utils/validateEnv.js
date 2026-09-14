const criticalEnvVariables = [
    "DB_NAME",
    "DB_USER",
    "DB_HOST",
    "JWT_SECRET",
];

const mailEnvVariables = [
    "MAIL_USER",
    "MAIL_APP_PASSWORD",
    "MAIL_FROM",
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

    const missingMail = mailEnvVariables.filter(
        (name) => !process.env[name] || !process.env[name].trim()
    );

    if (missingMail.length > 0) {
        console.warn(
            `⚠️ Warning: Missing mail environment variables: ${missingMail.join(", ")}. Email features will fail until configured.`
        );
    } else {
        console.log("✅ Email configuration validated");
    }

    console.log("✅ Core environment configuration validated");
}

module.exports = validateEnv;