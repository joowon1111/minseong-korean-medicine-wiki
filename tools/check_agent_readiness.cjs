/* Check real responsive disclosures, trust links and the effective meta policy. */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.ARCHIVE_TEST_BASE || 'http://127.0.0.1:8766';

(async () => {
  const browser = await chromium.launch({headless: true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {})});
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({viewport: {width, height: 900}});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        window.policyViolations = [];
        document.addEventListener('securitypolicyviolation', event => window.policyViolations.push(event.effectiveDirective));
      });
      await page.goto(base + '/', {waitUntil: 'domcontentloaded'});
      assert.equal(await page.locator('meta[name="referrer"]').getAttribute('content'), 'strict-origin-when-cross-origin');
      assert((await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).includes("object-src 'none'"));
      for (const path of ['/guide/', '/guide/contact/', '/guide/privacy/']) {
        assert.equal(await page.locator('.archive-publisher a').evaluateAll((links, path) =>
          links.filter(link => new URL(link.href).pathname === path).length, path), path === '/guide/' ? 1 : 0);
      }
      assert.equal(await page.locator('input:not([aria-label]):not([aria-labelledby])').count(), 0);
      const drawer = page.locator('header [data-archive-toggle="__drawer"]');
      if (width === 390) {
        await drawer.press('Enter');
        await page.waitForTimeout(350);
        assert(await page.locator('#__drawer').isChecked());
        assert.equal(await drawer.getAttribute('aria-expanded'), 'true');
        await drawer.press('Space');
        await page.waitForTimeout(350);
        assert.equal(await page.locator('#__drawer').isChecked(), false);
        assert.equal(await drawer.getAttribute('aria-expanded'), 'false');
        await drawer.press('Enter');
        await page.locator('.md-sidebar--primary a:visible').first().focus();
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
        assert.equal(await page.locator('#__drawer').isChecked(), false);
        assert(await drawer.evaluate(el => el === document.activeElement));
      }
      const search = page.locator('header [data-archive-toggle="__search"]');
      const input = page.locator('.md-search__input');
      if (await search.isVisible()) await search.press('Enter');
      await input.fill('공진단');
      const results = page.locator('#ms-ksearch-panel');
      await results.locator('.ms-ksearch-item').first().waitFor();
      assert.equal(await results.getAttribute('role'), 'region');
      assert.match(await input.getAttribute('aria-controls'), /ms-ksearch-panel/);
      await page.waitForFunction(() => document.getElementById('ms-ksearch-status')?.textContent.includes('검색 결과'));
      await input.press('ArrowDown');
      assert(await results.locator('.ms-ksearch-item').first().evaluate(el => el === document.activeElement));
      await page.keyboard.press('ArrowDown');
      assert(await results.locator('.ms-ksearch-item').nth(1).evaluate(el => el === document.activeElement));
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      assert(await input.evaluate(el => el === document.activeElement));
      await input.press('Escape');
      await page.waitForTimeout(350);
      assert(await results.isHidden());
      if (await search.isVisible()) {
        assert.equal(await search.getAttribute('aria-expanded'), 'false');
        assert(await search.evaluate(el => el === document.activeElement));
      }
      for (const [path, type] of [['/guide/', 'AboutPage'], ['/guide/contact/', 'ContactPage'], ['/guide/privacy/', 'WebPage']]) {
        const response = await page.goto(base + path, {waitUntil: 'domcontentloaded'});
        assert.equal(response.status(), 200);
        assert((await page.locator('article').innerText()).length > 200);
        const types = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts => scripts.flatMap(script => {
          const data = JSON.parse(script.textContent);
          return (data['@graph'] || [data]).map(node => node['@type']);
        }));
        assert(types.includes(type), path + ' must describe its real page purpose');
        assert.equal(await page.locator('.md-sidebar--primary a').evaluateAll(links => links.filter(link =>
          ['/guide/contact/', '/guide/privacy/'].includes(new URL(link.href).pathname)).length), 0);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal page overflow');
      }
      await page.goto(base + '/guide/', {waitUntil: 'domcontentloaded'});
      if (width === 390) await page.locator('header [data-archive-toggle="__drawer"]').click();
      const nested = page.locator('.md-sidebar--primary [data-archive-toggle^="__nav_"]:visible').first();
      if (await nested.count()) {
        const id = await nested.getAttribute('data-archive-toggle');
        const before = await page.locator('#' + id).isChecked();
        await nested.press('Space');
        await page.waitForTimeout(350);
        assert.equal(await page.locator('#' + id).isChecked(), !before);
        assert.equal(await nested.getAttribute('aria-expanded'), String(!before));
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
      await page.close();
      console.log('Trust pages, search and disclosure accessibility passed at ' + width + 'px');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
