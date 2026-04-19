require("dotenv").config();

module.exports = {
    // Naukri login credentials
    EMAIL: process.env.NAUKRI_EMAIL,
    PASSWORD: process.env.NAUKRI_PASSWORD,

    // Job search details
    KEYWORD: process.env.JOB_KEYWORD || "Fullstack Developer",
    LOCATION: process.env.JOB_LOCATION || "Bangalore",
    EXPERIENCE: process.env.EXPERIENCE || "1", // 1 year experience

    // Safety limit
    MAX_APPLY: Number(process.env.MAX_APPLY) || 3, // Reduced to 3 as requested

    // Application settings
    APPLY_MODE: 'naukri_only' // Only apply to Naukri-hosted applications
};
