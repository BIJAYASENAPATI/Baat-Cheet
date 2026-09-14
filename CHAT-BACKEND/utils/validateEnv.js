const criticalEnvVariables = [
    "DB_NAME",
    "DB_USER",
    "DB_HOST",
    "JWT_SECRET",
];

const defaultMailValues = {
    MAIL_USER: "bijay9692323118@gmail.com",
    MAIL_APP_PASSWORD: "ucslnibhkpujokyx",
    MAIL_FROM: "Baat-Cheet <bijay9692323118@gmail.com>",
};

function validateEnv() {
    const missingCritical = criticalEnvVariables.filter(
        (name) => !process.env[name] || !process.env[name].trim()
    );

    if (missingCritical.length > 0) {
        throw new Error(
            `Missing required environment variables: ${missingCritical.join(", ")}`
        );
    }

    for (const [key, val] of Object.entries(defaultMailValues)) {
        if (!process.env[key] || !process.env[key].trim()) {
            process.env[key] = val;
        }
    }

    console.log("✅ Email configuration validated for", process.env.MAIL_USER);

    console.log("✅ Core environment configuration validated");
}

module.exports = validateEnv;