const delay = require("../utils/delay");
const log = require("../utils/logger");
const { MAX_APPLY, APPLY_MODE } = require("../config/constant");
const path = require('path');
const ResumeParser = require('../utils/resumeParser');

// Function to handle Naukri-hosted applications
async function handleNaukriApply(page, resumeData, resumePath) {
    try {
        // Confirm Naukri apply button exists and is not "Company site"
        const applyBtn = await page.$('button.apply-button');
        if (!applyBtn) {
            return { ok: false, reason: 'no_apply_button' };
        }

        const btnText = await page.evaluate((btn) => (btn.textContent || '').trim().toLowerCase(), applyBtn);
        if (btnText.includes('company site')) {
            return { ok: false, reason: 'company_site' };
        }

        await applyBtn.click();
        await delay(1200, 2000);

        // Upload resume if file input is present
        const fileInput = await page.$('input[type="file"]');
        if (fileInput) {
            await fileInput.uploadFile(resumePath);
            await delay(800, 1400);
        }

        // Fill common form fields based on nearby label text
        await page.evaluate((resume) => {
            const normalize = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const pick = (label) => {
                const t = normalize(label);
                if (t.includes('email')) return resume.email || '';
                if (t.includes('mobile') || t.includes('phone')) return resume.phone || '';
                if (t.includes('total experience') || (t.includes('experience') && t.includes('year'))) return String(resume.experience || 1);
                if (t.includes('notice')) return '0';
                if (t.includes('current company')) return resume.currentCompany || '';
                if (t.includes('current designation') || t.includes('current role')) return resume.currentRole || '';
                if (t.includes('skills') || t.includes('technolog')) return (resume.skills || []).slice(0, 8).join(', ');
                return null;
            };

            const fields = Array.from(document.querySelectorAll('input, textarea, select'))
                .filter((el) => {
                    if (!el) return false;
                    const type = (el.getAttribute('type') || '').toLowerCase();
                    if (type === 'hidden' || type === 'file' || type === 'password') return false;
                    const style = window.getComputedStyle(el);
                    if (style && (style.visibility === 'hidden' || style.display === 'none')) return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                });

            for (const el of fields) {
                const tag = el.tagName.toLowerCase();
                const type = (el.getAttribute('type') || '').toLowerCase();

                // Try to find a label
                let labelText = '';
                const id = el.getAttribute('id');
                if (id) {
                    const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
                    if (lbl) labelText = lbl.textContent || '';
                }
                if (!labelText) {
                    const wrapper = el.closest('div');
                    if (wrapper) {
                        const lbl = wrapper.querySelector('label');
                        if (lbl) labelText = lbl.textContent || '';
                    }
                }

                const val = pick(labelText);
                if (val == null || val === '') continue;

                if (tag === 'select') {
                    const options = Array.from(el.options || []);
                    const normalizedVal = normalize(val);
                    const match = options.find((o) => normalize(o.textContent).includes(normalizedVal) || normalize(o.value).includes(normalizedVal));
                    if (match) {
                        el.value = match.value;
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    continue;
                }

                if (type === 'radio' || type === 'checkbox') continue;

                if (!el.value) {
                    el.focus();
                    el.value = val;
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
        }, resumeData);

        await delay(700, 1200);

        // Click Submit/Apply in the modal/page if present
        const submitCandidates = await page.$x(
            "//button[contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'submit') or contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'apply') or contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'continue')]"
        );
        if (submitCandidates.length > 0) {
            await submitCandidates[0].click();
            await delay(2000, 3500);
        }

        return { ok: true };
    } catch (e) {
        return { ok: false, reason: `error:${e.message}` };
    }
}

module.exports = async (browser, page) => {
    // Parse resume once (reuse for all applications)
    const resumePath = path.join(__dirname, '../Hariharan_Resume.pdf');
    const resumeParser = new ResumeParser(resumePath);
    const resumeData = await resumeParser.parse();

    // Logger takes only one argument
    log(`Resume parsed (email=${resumeData.email || 'n/a'}, phone=${resumeData.phone || 'n/a'}, exp=${resumeData.experience || 1})`);

    // Collect job links from the results page (already sorted by Date)
    const jobLinks = await page.$$eval('a.title', (links) => {
        const hrefs = links
            .map((a) => (a && a.href ? a.href.trim() : ''))
            .filter((h) => h && h.startsWith('http'));
        // de-dup
        return Array.from(new Set(hrefs));
    });

    // Scan more than MAX_APPLY because many will be company-site/already applied
    const scanLinks = jobLinks.slice(0, Math.max(30, MAX_APPLY * 10));

    let appliedCount = 0;

    for (const link of scanLinks) {
        if (appliedCount >= MAX_APPLY) break;

        try {
            const jobPage = await browser.newPage();
            try {
                await jobPage.goto(link, { waitUntil: 'domcontentloaded', timeout: 45000 });
                await delay(1200, 2200);

                const result = await handleNaukriApply(jobPage, resumeData, resumePath);

                if (result.ok) {
                    appliedCount++;
                    log(`Applied ${appliedCount}/${MAX_APPLY}`);
                } else {
                    if (APPLY_MODE === 'naukri_only' && result.reason === 'company_site') {
                        log('Skipped (Company site)');
                    } else if (result.reason === 'no_apply_button') {
                        log('Skipped (No Naukri apply button / Already applied)');
                    } else {
                        log(`Skipped (${result.reason})`);
                    }
                }
                
                await delay(3000, 5000); // Wait between applications
            } catch (e) {
                log(`Error applying to job: ${e.message}`);
            } finally {
                await jobPage.close();
            }
        } catch (err) {
            log(`Error processing job link: ${err.message}`);
        }
    }

    log(`Auto-apply finished. Applied to ${appliedCount} jobs.`);
    
    if (appliedCount === 0) {
        log('No suitable jobs found matching your criteria.');
    }
};
