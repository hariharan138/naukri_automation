const puppeteer = require("puppeteer");

module.exports = async () => {
    return await puppeteer.launch({
        headless: false,
        defaultViewport: null,
        args: [
            "--start-maximized",
            "--disable-blink-features=AutomationControlled",
            "--deny-permission-prompts",
            "--disable-geolocation"
        ],
        ignoreDefaultArgs: [
            "--enable-automation"
        ]
    });
};
