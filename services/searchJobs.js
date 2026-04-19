const delay = require("../utils/delay");
const log = require("../utils/logger");
const { KEYWORD, LOCATION, EXPERIENCE } = require("../config/constant");

module.exports = async (page) => {
    // Wait for page to settle after login
    await delay(3000, 4000);

    log("Searching for job search fields...");

    // Try different selectors that might be on the page
    const searchSelectors = [
        'input[placeholder="Search jobs here"]',
        'input[placeholder="Enter skills / designations / companies"]',
        'input.suggestor-input',
        '#qsb-keyword-sugg'
    ];

    let skillsSelector = null;
    for (const selector of searchSelectors) {
        try {
            await page.waitForSelector(selector, { timeout: 5000 });
            skillsSelector = selector;
            log(`Found search field with selector: ${selector}`);
            break;
        } catch (e) {
            // Try next selector
            continue;
        }
    }

    if (!skillsSelector) {
        throw new Error("Could not find any job search input field");
    }

    // Clear and type in the search field
    await page.click(skillsSelector, { clickCount: 3 }); // Select all
    await delay(500, 1000);
    await page.keyboard.press('Backspace');
    await delay(500, 1000);
    await page.type(skillsSelector, KEYWORD, { delay: 100 });

    log(`Entered keyword: ${KEYWORD}`);

    // Try to find location field
    const locationSelectors = [
        'input[placeholder="Enter location"]',
        'input[placeholder="Select location"]',
        '#qsb-location-sugg'
    ];

    for (const selector of locationSelectors) {
        try {
            await page.waitForSelector(selector, { timeout: 5000 });
            await page.click(selector, { clickCount: 3 });
            await delay(500, 1000);
            await page.keyboard.press('Backspace');
            await delay(500, 1000);
            await page.type(selector, LOCATION, { delay: 100 });
            log(`Entered location: ${LOCATION}`);
            break;
        } catch (e) {
            continue;
        }
    }

    // Apply experience from the top search bar dropdown ("Select experience" -> "1 year")
    try {
        await delay(800, 1200);

        const expText = String(EXPERIENCE || '1').trim();
        const expLabels = [
            `${expText} year`,
            `${expText} years`,
            `${expText} yr`,
            `${expText} yrs`
        ];

        let openedVia = null;

        // 1) Prefer XPath by visible text (very reliable when present)
        const triggerByText = await page.$x(
            "//*[normalize-space(translate(., 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'))='select experience']"
        );
        if (triggerByText.length > 0) {
            await triggerByText[0].click();
            openedVia = 'xpath:text(select experience)';
        }

        // 2) Fallback: input placeholder contains experience
        if (!openedVia) {
            const trigger = await page.$('input[placeholder*="experience" i]');
            if (trigger) {
                await trigger.click();
                openedVia = 'css:input[placeholder*=experience]';
            }
        }

        // 3) Fallback: aria-label contains experience / combobox
        if (!openedVia) {
            const trigger = await page.$('[aria-label*="experience" i], [role="combobox"]');
            if (trigger) {
                await trigger.click();
                openedVia = 'css:aria-label/combobox';
            }
        }

        // 4) Last fallback: broad DOM text scan
        if (!openedVia) {
            const opened = await page.evaluate(() => {
                const candidates = Array.from(document.querySelectorAll('button, div, span'));
                const trigger = candidates.find((el) => {
                    const t = (el.textContent || '').trim().toLowerCase();
                    return t === 'select experience' || t === 'experience';
                });
                if (trigger) {
                    trigger.click();
                    return true;
                }
                return false;
            });
            if (opened) openedVia = 'evaluate:text-scan';
        }

        if (!openedVia) {
            throw new Error('Experience dropdown trigger not found');
        }

        await delay(500, 900);

        // Pick option by XPath (exact match then contains match)
        let picked = false;
        for (const label of expLabels) {
            const exact = await page.$x(
                `//*[normalize-space(translate(., 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'))='${label}']`
            );
            if (exact.length > 0) {
                await exact[0].click();
                picked = true;
                break;
            }
        }

        if (!picked) {
            for (const label of expLabels) {
                const contains = await page.$x(
                    `//*[contains(normalize-space(translate(., 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')), '${label}')]`
                );
                if (contains.length > 0) {
                    await contains[0].click();
                    picked = true;
                    break;
                }
            }
        }

        if (!picked) {
            throw new Error(`Experience option not found for: ${EXPERIENCE}`);
        }

        log(`Selected experience: ${EXPERIENCE} (opened via ${openedVia})`);
        await delay(600, 1000);
    } catch (e) {
        log(`Could not set experience dropdown: ${e.message}`);
    }

    // Press Enter or click search button
    await delay(1000, 2000);
    await page.keyboard.press("Enter");

    log("Submitted job search with 1 year experience filter");

    await delay(8000, 12000);
};
