const delay = require("../utils/delay");
const log = require("../utils/logger");
const { EMAIL, PASSWORD } = require("../config/constant");

module.exports = async (page) => {
    await page.goto("https://www.naukri.com", {
        waitUntil: "networkidle2"
    });

    await page.waitForSelector("#login_Layer");
    await page.click("#login_Layer");

    await page.waitForSelector(
        "input[placeholder='Enter your active Email ID / Username']",
        { timeout: 60000 }
    );

    await page.type(
        "input[placeholder='Enter your active Email ID / Username']",
        EMAIL,
        { delay: 120 }
    );

    await page.type(
        "input[placeholder='Enter your password']",
        PASSWORD,
        { delay: 120 }
    );

    await page.click("button[type='submit']");

    log("Logged in successfully");

    await delay(6000, 9000);
};
