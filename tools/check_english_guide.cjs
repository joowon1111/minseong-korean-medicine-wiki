// Run against a built site served at GUIDE_BASE_URL. Browser dependency is CI-only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = process.env.GUIDE_BASE_URL || 'http://127.0.0.1:8766';

(async () => {
  const browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {})});
  try {
    fs.mkdirSync('guide-browser-results', { recursive: true });
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const searchRequests = [];
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (['/search/search_index.json', '/assets/korean-search-index.json', '/assets/korean-search-index.json.gz', '/assets/korean-search-index-catalog.json'].includes(path)) searchRequests.push(path);
      });
      await page.goto(base + '/', { waitUntil: 'networkidle' });
      assert.deepEqual(searchRequests, [], 'Reading the homepage must not fetch either full-text search index');
      const routes = page.getByRole('heading', {name:'무엇을 알고 있나요?'});
      assert(await routes.count());
      const map = page.locator('article a[href="acupoint-network/3d-map/"]');
      assert.equal(await map.count(), 1, 'The home guide must link directly to the 3D map');
      const entry = page.locator('article .km-guide-entry a');
      assert(await entry.isVisible(), 'Home English entrance must be visible');
      await entry.click();
      await page.waitForURL('**/korean-medicine-guide/');
      assert.equal((await page.locator('article h1').innerText()).replace(/¶$/, ''), 'Korean Medicine Guide');
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      assert.equal(await page.locator('article').getAttribute('lang'), 'en');
      assert.equal(await page.locator('.km-guide-nav a').count(), 8);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      assert(!overflow, `Page overflow at ${width}px`);
      await page.screenshot({ path: `guide-browser-results/guide-${width}.png` });
      await page.locator('.km-guide-nav a[href="#sasang-medicine"]').click();
      assert.equal(new URL(page.url()).hash, '#sasang-medicine');
      assert(await page.locator('#sasang-medicine').isVisible());
      const question = page.locator('article details').filter({ hasText: 'Can I find my Sasang constitution' });
      await question.locator('summary').click();
      assert(await question.evaluate(el => el.open), 'FAQ must expand');
      assert((await question.innerText()).includes('A personality result is insufficient'));
      assert(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'Expanded FAQ overflow');
      await page.screenshot({ path: `guide-browser-results/faq-${width}.png` });
      await page.goto(base + '/');
      assert.deepEqual(searchRequests, [], 'Reading and navigation must keep search indices deferred');
      const search = page.locator('.md-search__input');
      if (!(await search.isVisible())) await page.locator('label[for="__search"]').first().click();
      await search.fill('Korean Medicine');
      await page.locator('a[href="/korean-medicine-guide/"]').filter({ hasText: 'Korean Medicine Guide' }).first().waitFor({ state: 'visible' });
      assert.equal(searchRequests.filter(path => path === '/search/search_index.json').length, 1, 'Native fallback search must load once on search intent');
      await page.waitForFunction(() => document.getElementById('ms-ksearch-panel')?.getAttribute('aria-busy') === 'false');
      assert.equal(searchRequests.filter(path => path === '/assets/korean-search-index-catalog.json').length, 1);
      assert.equal(searchRequests.filter(path => path === '/assets/korean-search-index.json.gz').length, 1);
      await page.goto(base + '/conditions/insomnia/?h=' + encodeURIComponent('수면'));
      await page.locator('article mark').first().waitFor({state:'attached'});
      assert.equal(searchRequests.filter(path => path === '/search/search_index.json').length, 2, 'Explicit highlight links must still load the native index');
      console.log(`PASS ${width}px: home entrance, English language, eight sections, no horizontal overflow, Sasang anchor, expandable FAQ, English search`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
