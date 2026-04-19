const createBrowser = require("./services/browser");
const login = require("./services/login");
const searchJobs = require("./services/searchJobs");
const applyJobs = require("./services/applyJobs");
const log = require("./utils/logger");

(async () => {
    let browser;

    try {
        log("Starting Naukri auto-apply bot");

        // 1️⃣ Launch browser
        browser = await createBrowser();

        // 2️⃣ Open new tab
        const page = await browser.newPage();

        // 3️⃣ Login
        await login(page);

        // 4️⃣ Search jobs
        await searchJobs(page);

        // 5️⃣ Apply jobs (MAX 10)
        await applyJobs(browser, page);

        log("✅ Auto-apply completed safely");
    } catch (error) {
        console.error("❌ Error occurred:", error.message);
    } finally {
        // ❗ Do NOT close browser automatically
        // Closing browser too fast looks suspicious
        log("Process finished (browser left open intentionally)");
    }
})();
