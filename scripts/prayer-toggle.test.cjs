const {test} = require('node:test');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

test('the Prayer Mode switch starts listening with consent and stops when switched off', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({serviceWorkers: 'block', viewport: {width: 1536, height: 900}});
    await page.addInitScript(() => {
      window.SpeechRecognition = class {
        start(){ window.micActive = true; this.onaudiostart(); }
        abort(){ window.micActive = false; }
      };
    });
    await page.goto(process.env.QTV_TEST_URL);
    await page.waitForFunction(() => window.prayerMode);
    const title = page.locator('header .mid');
    assert.match(await title.textContent(), /الفاتحة/);
    assert.equal(await title.evaluate(el => getComputedStyle(el).fontSize), '24px');
    const toggle = async () => {
      await page.evaluate(() => showMenu());
      await page.locator('[data-act="prayer"]').click();
    };
    await toggle();
    await page.locator('#prayerConsent').waitFor();
    assert.equal(await page.evaluate(() => window.micActive), undefined);
    await page.locator('#prayerConsent').check();
    await page.locator('#prayerStart').click();
    assert.equal(await page.locator('#prayerToggle').getAttribute('aria-pressed'), 'true');
    await toggle();
    assert.equal(await page.evaluate(() => window.micActive), false);
    await toggle();
    assert.equal(await page.locator('#prayerToggle').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => window.micActive), true);
  } finally {
    await browser.close();
  }
});
