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
      const requests = [], errors = [], nativeRequests = [];
      page.on('request', r => {if (/korean-search(?:-index|-manifest|\/)/.test(r.url())) requests.push(r.url());});
      page.on('request', r => {if (r.url().endsWith('/search/search_index.json')) nativeRequests.push(r.url());});
      page.on('pageerror', e => errors.push(e.message));
      let release;
      const gate = new Promise(resolve => {release = resolve;});
      await page.route('**/korean-search/core-*.json.gz', async route => {await gate; await route.continue();});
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
        const result = panel.locator(`.ms-ksearch-item[href^="${url}#ms-p-"]`);
        await result.waitFor();
        await page.waitForFunction(() => document.getElementById('ms-ksearch-panel')?.getAttribute('aria-busy') === 'false');
        assert((await result.innerText()).includes(query), 'Show the matching late-article passage');
      }
      const wuling = panel.locator('.ms-ksearch-item[href^="/formulas/wuling-san/#ms-p-"]');
      for (const [query, expected] of [
        ['10.3389/fphar.2024.1412190', '10.3389/fphar.2024.1412190'],
        ['豬苓（十八銖，去皮）　澤瀉（一兩六銖）', '十八銖'],
        ['비수술만성경막하혈종', '비수술 만성 경막하혈종'],
        ['비수술 만성 경막 하 혈종', '비수술 만성 경막하혈종'],
      ]) {
        await input.fill(query);
        await wuling.locator('mark').filter({hasText: expected}).waitFor();
        const hash = new URL(await wuling.evaluate(a => a.href)).hash;
        const article = await browser.newPage({viewport: {width, height: 900}});
        await article.goto(base + '/formulas/wuling-san/' + hash);
        assert((await article.locator(':target').innerText()).includes(expected));
        await article.close();
      }
      await input.fill('오령산');
      await page.waitForFunction(() => document.querySelector('#ms-ksearch-panel .ms-ksearch-item')?.getAttribute('href') === '/formulas/wuling-san/' && document.getElementById('ms-ksearch-panel').getAttribute('aria-busy') === 'false');
      const sections = panel.locator('.ms-ksearch-section[href^="/formulas/wuling-san/#ms-p-"]');
      assert.equal(await sections.count(), 2);
      assert.notEqual(await sections.first().innerText(), await sections.last().innerText());
      await input.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert(await sections.first().evaluate(link => link === document.activeElement));
      await page.keyboard.press('ArrowUp');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({path: `archive-browser-results/fulltext-search-${width}.png`});
      await input.press('Escape');
      assert(await panel.isHidden());
      assert.equal(requests.filter(url => /catalog-.*\.json\.gz$/.test(url)).length, 1);
      assert.equal(requests.filter(url => /core-.*\.json\.gz$/.test(url)).length, 1);
      await input.fill('오령산');
      await sections.first().waitFor();
      const expected = await sections.first().evaluate(link => link.href);
      await sections.first().press('Enter');
      const nav = page.locator('.ms-passage-nav');
      await nav.waitFor();
      // Material debounces scroll tracking. Force a second heading into view
      // and allow the tracking callback to run before testing the shared URL.
      const scrollAcrossHeadings = async tab => {
        await tab.waitForTimeout(800);
        await tab.mouse.wheel(0, 800);
        await tab.waitForTimeout(650);
        await tab.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await tab.waitForTimeout(900);
      };
      await scrollAcrossHeadings(page);
      assert.equal(page.url(), expected);
      const shared = await browser.newPage({viewport: {width, height: 900}});
      await shared.goto(page.url());
      const target = shared.locator(':target');
      assert.equal(await target.getAttribute('id'), new URL(expected).hash.slice(1));
      assert((await target.innerText()).includes('오령산'));
      assert.equal(await shared.locator('.ms-passage-nav').count(), 0);
      await scrollAcrossHeadings(shared);
      assert.equal(shared.url(), expected);
      // Explicit TOC links must still work and release the passage guard.
      const heading = await shared.locator('a.md-nav__link[href^="#"]').first().evaluate(link => {
        link.click();
        return link.hash;
      });
      await shared.waitForFunction(hash => location.hash === hash, heading);
      await scrollAcrossHeadings(shared);
      assert.notEqual(new URL(shared.url()).hash, heading);
      assert(!new URL(shared.url()).hash.startsWith('#ms-p-'));
      await shared.close();
      const first = page.url();
      const count = await nav.locator('[role=status]').innerText();
      const historyLength = await page.evaluate(() => history.length);
      assert(await nav.evaluate(el => el.getBoundingClientRect().width <= innerWidth));
      const next = nav.getByRole('button', {name: '다음 일치 문단'});
      await next.click();
      const second = page.url();
      await page.waitForTimeout(900);
      assert.equal(page.url(), second);
      assert.notEqual(page.url(), first);
      assert.notEqual(await nav.locator('[role=status]').innerText(), count);
      assert.equal(await page.locator(':target mark[data-ms-hit]').first().innerText(), '오령산');
      assert.equal(await page.evaluate(() => history.length), historyLength);
      await nav.getByRole('button', {name: '이전 일치 문단'}).press('Enter');
      assert.equal(page.url(), first);
      assert.equal(await nav.locator('[role=status]').innerText(), count);
      if (width === 390) await nav.getByRole('button', {name: '문단 이동 닫기'}).click();
      else await page.keyboard.press('Escape');
      assert.equal(await nav.count(), 0);
      assert.equal(await page.locator('mark[data-ms-hit]').count(), 0);
      assert.deepEqual(errors, []);
      assert.equal(nativeRequests.length, 0, "Successful full-text results must not download the secondary index");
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
      else await page.route('**/korean-search/*.json.gz', route => route.fulfill({status: 503, body: 'unavailable'}));
      await page.goto(base + '/', {waitUntil: 'networkidle'});
      const input = page.locator('.md-search__input');
      const toggle = page.locator('header [data-archive-toggle="__search"]');
      if (await toggle.isVisible()) await toggle.click();
      await input.waitFor({state: 'visible'});
      await input.fill('42584167');
      await page.locator('#ms-ksearch-panel .ms-ksearch-item[href^="/formulas/wuling-san/#ms-p-"]').waitFor();
      const link = page.locator('.ms-ksearch-item[href^="/formulas/wuling-san/#ms-p-"]');
      assert.match(await link.innerText(), /비수술 환자와 적용 범위/);
      await link.press('Enter');
      await page.locator(':target mark[data-ms-hit]').waitFor();
      assert.equal(await page.locator(':target mark[data-ms-hit]').innerText(), '42584167');
      assert.equal(await page.locator('.ms-passage-nav').count(), 0);
      await page.close();
    }
    // Same browser cache survives a document navigation. Only the tiny current
    // manifest is revalidated; prose and identical result locations stay local.
    const cached = await browser.newPage({viewport: {width: 390, height: 900}});
    const assets = [];
    cached.on('request', r => {if (/korean-search\/.*\.json/.test(r.url())) assets.push(r.url());});
    const query = async () => {
      const input = cached.locator('.md-search__input');
      if (!await input.isVisible()) await cached.locator('header [data-archive-toggle="__search"]').click();
      await input.fill('42584167');
      await cached.waitForFunction(() => document.getElementById('ms-ksearch-panel')?.getAttribute('aria-busy') === 'false');
      return cached.locator('.ms-ksearch-item').first().getAttribute('href');
    };
    await cached.goto(base + '/conditions/insomnia/');
    const firstResult = await query(), transferred = assets.length;
    assert(transferred > 0);
    await cached.goto(base + '/conditions/rhinitis/');
    assert.equal(await query(), firstResult);
    assert.equal(assets.length, transferred, 'Do not retransmit unchanged assets after navigation');
    await cached.close();

    for (const trigger of ['no-match', 'script-failure', 'shared-highlight']) {
      const page = await browser.newPage();
      let native = 0;
      page.on('request', r => {if (r.url().endsWith('/search/search_index.json')) native++;});
      if (trigger === 'script-failure')
        await page.route('**/korean-search-185.js*', route => route.abort());
      await page.goto(base + '/' + (trigger === 'shared-highlight' ? '?h=42584167' : ''), {waitUntil: 'networkidle'});
      if (trigger !== 'shared-highlight') {
        assert.equal(native, 0);
        const input = page.locator('.md-search__input');
        const toggle = page.locator('header [data-archive-toggle="__search"]');
        if (await toggle.isVisible()) await toggle.click();
        await input.fill('zzzznomatch991127qzx');
      }
      console.log("Checking native fallback: " + trigger);
      await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/search/search_index.json')));
      assert.equal(native, 1, trigger + ' retains the native search fallback');
      await page.close();
    }
    console.log('PASS: 390/1440px full-text worker, lazy loading, late passages, shared fragments, TOC tracking, focus, compression fallback and dedicated-worker startup fallback');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
