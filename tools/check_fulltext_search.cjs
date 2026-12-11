// Real worker, compressed/full JSON fallback, long-article matches and keyboard focus.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.ARCHIVE_TEST_BASE || 'http://127.0.0.1:8766';

(async () => {
  const browser = await chromium.launch({headless: true,
    ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {})});
  fs.mkdirSync('archive-browser-results', {recursive: true});
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({viewport: {width, height: 900}});
      const requests = [], errors = [];
      page.on('request', r => {if (r.url().includes('korean-search-index')) requests.push(r.url());});
      page.on('pageerror', e => errors.push(e.message));
      let release;
      const gate = new Promise(resolve => {release = resolve;});
      await page.route('**/korean-search-index.json.gz', async route => {await gate; await route.continue();});
      await page.goto(base + '/conditions/insomnia/', {waitUntil: 'networkidle'});
      assert.equal(requests.length, 0, 'Reading an article must not fetch the search data');
      const toggle = page.locator('header [data-archive-toggle="__search"]');
      if (await toggle.isVisible()) await toggle.click();
      const input = page.locator('.md-search__input');
      await input.fill('공진단');
      const panel = page.locator('#ms-ksearch-panel');
      await panel.locator('.ms-ksearch-item').first().waitFor();
      assert.equal(await panel.getAttribute('aria-busy'), 'true');
      await input.press('ArrowDown');
      const focused = await page.evaluate(() => document.activeElement.getAttribute('href'));
      release();
      await page.waitForFunction(() => document.getElementById('ms-ksearch-panel')?.getAttribute('aria-busy') === 'false');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), focused,
        'Final results must preserve the focused result');
      for (const [query, url] of [['42584167', '/formulas/wuling-san/'], ['e14035', '/conditions/insomnia/']]) {
        await input.fill(query);
        const result = panel.locator(`.ms-ksearch-item[href="${url}"]`);
        await result.waitFor();
        await page.waitForFunction(() => document.getElementById('ms-ksearch-panel')?.getAttribute('aria-busy') === 'false');
        assert((await result.innerText()).includes(query), 'Show the matching late-article passage');
      }
      await input.fill('오령산');
      await page.waitForFunction(() => document.querySelector('#ms-ksearch-panel .ms-ksearch-item')?.getAttribute('href') === '/formulas/wuling-san/' && document.getElementById('ms-ksearch-panel').getAttribute('aria-busy') === 'false');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({path: `archive-browser-results/fulltext-search-${width}.png`});
      await input.press('Escape');
      assert(await panel.isHidden());
      assert.equal(requests.filter(url => url.includes('catalog.json')).length, 1);
      assert.equal(requests.filter(url => url.endsWith('.json.gz')).length, 1);
      assert.deepEqual(errors, []);
      await page.close();
    }
    for (const blockedWorker of [false, true]) {
      const page = await browser.newPage({viewport: {width: 390, height: 900}});
      if (blockedWorker) await page.addInitScript(() => {
        // Keep Material's own search worker available while failing only the
        // new dedicated worker, as a CSP/startup failure would do.
        const NativeWorker = window.Worker;
        window.Worker = class extends NativeWorker {
          constructor(url, options) {
            if (String(url).includes('/assets/korean-search-185.js'))
              throw new DOMException('Dedicated search worker unavailable', 'SecurityError');
            super(url, options);
          }
        };
      });
      else await page.route('**/korean-search-index.json.gz', route => route.fulfill({status: 503, body: 'unavailable'}));
      await page.goto(base + '/', {waitUntil: 'networkidle'});
      const input = page.locator('.md-search__input');
      const toggle = page.locator('header [data-archive-toggle="__search"]');
      if (await toggle.isVisible()) await toggle.click();
      await input.waitFor({state: 'visible'});
      await input.fill('42584167');
      await page.locator('#ms-ksearch-panel .ms-ksearch-item[href="/formulas/wuling-san/"]').waitFor();
      await page.close();
    }
    console.log('PASS: 390/1440px full-text worker, lazy loading, late passages, focus, compression fallback and dedicated-worker startup fallback');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
