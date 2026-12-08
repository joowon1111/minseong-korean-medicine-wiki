/* Real keyboard focus, accessible state and shared routes on desktop and mobile. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {regions}=require('../docs/assets/acupoint-3d/pain.js');
const base=process.env.ARCHIVE_TEST_BASE||'http://127.0.0.1:8766';
const viewer='/assets/acupoint-3d/index.html';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for(const width of [1440,390]) {
      const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
      page.setDefaultTimeout(60000);
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+viewer);
      await page.locator('#detail .code').waitFor();
      assert.equal(await page.locator('button[data-mode="acu"]').getAttribute('aria-pressed'),'true');
      await page.locator('button[data-mode="pain"]').click();
      const original=await page.locator('[data-region="knee"]').elementHandle();
      await original.focus();await page.keyboard.press('Enter');
      assert(await original.evaluate(el=>el.isConnected && document.activeElement===el),'region control and focus survive Enter');
      assert.equal(await original.getAttribute('aria-pressed'),'true');
      assert.equal(await original.getAttribute('aria-controls'),'pain-detail');
      assert.equal(await page.locator('[data-region][aria-pressed="true"]').count(),1);
      assert.equal(await page.getByRole('status').filter({hasText:'무릎 선택됨 · 증상 5개'}).count(),1);
      assert((await page.locator('#pain-regions').ariaSnapshot()).includes('button "무릎" [pressed]'));
      await page.keyboard.press('Space');
      assert(await original.evaluate(el=>document.activeElement===el),'Space preserves focus');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.region),'calf');
      await page.keyboard.press('Shift+Tab');
      assert(await original.evaluate(el=>document.activeElement===el),'reverse Tab returns to region');
      for(let i=0;i<4;i++) await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'pain-skip','remaining regions lead to the symptom shortcut in DOM order');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.symptom),'0');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('[data-symptom="0"]').getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'/conditions/stairs-knee-pain/');
      await page.keyboard.press('Shift+Tab');await page.keyboard.press('Space');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.symptom),'1','closed answer links leave Tab order');
      // Every published symptom and link retains its numeric shared route.
      assert.equal(regions.reduce((n,r)=>n+r.symptoms.length,0),64);
      for(const r of regions) {
        await page.locator(`[data-region="${r.id}"]`).click();
        assert.equal(await page.locator('[data-symptom]').count(),r.symptoms.length);
        for(let i=0;i<r.symptoms.length;i++) {
          await page.locator(`[data-symptom="${i}"]`).press('Enter');
          const url=new URL(page.url());
          assert.equal(url.searchParams.get('region'),r.id);
          assert.equal(url.searchParams.get('symptom'),String(i));
          assert.deepEqual(await page.locator(`#pain-answer-${i} a`).evaluateAll(els=>els.map(el=>el.getAttribute('href'))),r.symptoms[i].links.map(l=>l.href));
        }
      }
      await page.reload();
      await page.locator('[data-region="foot"][aria-pressed="true"]').waitFor();
      assert.equal(await page.locator('[data-symptom="3"]').getAttribute('aria-expanded'),'true');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      // A failed model must retain both the shared region and the symptom target.
      await page.route('**/acupoint-3d/model.json',route=>route.abort());
      await page.goto(base+'/acupoint-network/3d-map/?mode=pain&region=knee&symptom=4');
      const frame=page.frameLocator('[data-map-frame]');
      const sharedTarget=frame.locator('.pain-shared-symptom');
      await sharedTarget.waitFor();
      assert.equal(await sharedTarget.innerText(),regions.find(r=>r.id==='knee').symptoms[4].text);
      assert(await sharedTarget.evaluate(el=>el===document.activeElement));
      assert.equal(await frame.locator('#pain-detail>details[open] summary').innerText(),'무릎');
      assert.equal(new URL(page.url()).searchParams.has('mode'),false,'parent retains its default acupoint route rule');
      for(const [region,symptom] of [['shoulder','0'],['wrist','5'],['knee','4'],['abdomen','0'],['knee',null],['knee','99'],['knee','1.5'],['missing','0']]) {
        const query=new URLSearchParams({mode:'pain',region});if(symptom!==null)query.set('symptom',symptom);
        const url=base+viewer+'?'+query;
        await page.goto(url);
        await page.locator('#pain-detail>details').first().waitFor();
        assert.equal(page.url(),url,'fallback preserves shared URL');
        assert.equal(await page.locator('#pain-detail>details').count(),16);
        const r=regions.find(r=>r.id===region);
        assert.equal(await page.locator('#pain-detail>details[open]').count(),r ? 1 : 0);
        if(r) {
          const group=page.locator('#pain-detail>details[open]');
          assert.equal(await group.locator('summary').innerText(),r.label);
          const valid=symptom!==null && Number.isInteger(Number(symptom)) && !!r.symptoms[Number(symptom)];
          if(valid) {
            const target=page.locator('.pain-shared-symptom');
            assert.equal(await target.innerText(),r.symptoms[Number(symptom)].text);
            assert(await target.evaluate(el=>el===document.activeElement));
            await page.keyboard.press('Tab');
            assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),r.symptoms[Number(symptom)].links[0].href);
          } else assert(await group.locator('summary').evaluate(el=>el===document.activeElement));
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      assert.deepEqual(errors,[]);
      console.log(`${width}px: stable region controls, Enter/Space, Tab/Shift+Tab, pressed/expanded states, 64 symptom routes and model-failure shared links passed`);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
