/* Acceptance checks for actual WebGL rendering, archive navigation and graceful failure. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.ARCHIVE_TEST_BASE||'http://127.0.0.1:8766';
async function checkAbdominalSafety(scope) {
  const notice = scope.locator('.pain-safety');
  assert.equal(await notice.count(), 1);
  await notice.waitFor({state:'visible'});
  const text = await notice.innerText();
  for (const phrase of ['즉시 응급진료','119','극심한 복통','실신','피를 토함','검은변','많은 혈변','임신 가능성','질출혈','당일 진료','오른쪽 아랫배','발열·황달','반복 구토·소변 감소']) assert(text.includes(phrase), phrase);
  assert.equal(await notice.locator('a').getAttribute('href'), '/conditions/abdominal-pain/#_2');
  assert.equal(await notice.locator('a').getAttribute('target'), '_top');
  return text;
}
(async()=>{
  fs.mkdirSync('archive-browser-results',{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const [name,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]){
      const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
      // Software WebGL on shared runners can stall the compositor during
      // document teardown and scroll stability checks. Keep the same real
      // interactions and assertions, with bounded budgets for that renderer.
      page.setDefaultTimeout(60000);
      page.setDefaultNavigationTimeout(90000);
      console.log(`${name}: checking real WebGL and pain navigation`);
      page.on('pageerror',e=>errors.push(e.message));
      let heavy=0;page.on('request',r=>{if(r.url().includes('/acupoint-3d/model.json'))heavy++;});
      await page.goto(base+'/acupoint-network/3d-map/');
      // The page now opens the default acupoint view automatically.
      const frame=page.frameLocator('[data-map-frame]');
      await frame.locator('#detail .code').filter({hasText:'ST36'}).waitFor({timeout:30000});
      const iframe=page.frames().find(f=>f.url().includes('/assets/acupoint-3d/index.html'));
      assert(await iframe.evaluate(()=>!!window.__acu));assert.equal(heavy,1);
      await frame.locator('#q').fill('合谷');
      await frame.locator('#results button').first().click();
      await frame.locator('#detail .code').filter({hasText:'LI4'}).waitFor();
      await page.waitForURL(url=>url.searchParams.get('point')==='LI4');
      assert((await frame.locator('[data-archive-link]').getAttribute('href')).includes('/li4-hegu/'));
      await frame.locator('#chips [data-m="LI"]').click();
      assert.equal(await frame.locator('#list button').count(),20);
      await frame.locator('#tBones').click();await frame.locator('#tMuscle').click();
      assert(await iframe.evaluate(()=>window.__acu.state.bones&&window.__acu.state.muscle));
      await frame.locator('#tBones').click();await frame.locator('#tMuscle').click();
      await frame.locator('#detail [data-focus]').click();
      await iframe.waitForFunction(()=>window.__acu.cam.dist<60);
      await iframe.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('unavailable'))}}));
      await frame.locator('#share-point').click();
      await frame.locator('#share-fallback').waitFor({state:'visible'});
      assert.equal(new URL(await frame.locator('#share-fallback').inputValue()).searchParams.get('point'),'LI4');
      await page.screenshot({path:`archive-browser-results/${name}-3d-point.png`});
      await frame.locator('#today-point').click();
      const expected=await iframe.evaluate(async()=>{
        const j=await (await fetch('/assets/daily-korean-medicine/data.json')).json(),now=new Date(Date.now()+9*60*60*1000);
        const day=Math.floor((Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-Date.UTC(now.getUTCFullYear(),0,1))/86400000);
        return j.points[day%j.points.length].code;
      });
      assert.equal(await frame.locator('#detail .code').innerText(),expected);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert(await iframe.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.goto(base+'/acupoint-network/3d-map/?point=KI3');
      await page.frameLocator('[data-map-frame]').locator('#detail .code').filter({hasText:'KI3'}).waitFor({timeout:30000});
      await page.goto(base+'/acupuncture/points/gv20-baihui/#_1');
      const sequence=page.getByRole('navigation',{name:'같은 경맥의 이전·다음 경혈'});
      assert.equal(await sequence.locator('[rel="prev"]').getAttribute('href'),'/acupuncture/points/gv19/');
      assert.equal(await sequence.locator('[rel="next"]').getAttribute('href'),'/acupuncture/points/gv21/');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const detailMapLink=page.getByRole('link',{name:'3D 지도에서 백회 GV20 보기 →',exact:true});
      assert.equal(await detailMapLink.getAttribute('href'),'/acupoint-network/3d-map/?point=GV20');
      await detailMapLink.scrollIntoViewIfNeeded();
      await page.screenshot({path:`archive-browser-results/${name}-detail-3d-link.png`});
      await detailMapLink.click();
      await page.frameLocator('[data-map-frame]').locator('#detail .code').filter({hasText:'GV20'}).waitFor({timeout:30000});
      await page.goto(base+'/acupoint-network/standard-atlas/?point=LI4#clinical-explorer');
      const atlas=page.locator('[data-detail]');
      const atlasMapLink=atlas.getByRole('link',{name:'3D로 보기',exact:true});
      await atlasMapLink.waitFor();
      assert.equal(await atlasMapLink.getAttribute('href'),'/acupoint-network/3d-map/?point=LI4');
      await atlasMapLink.scrollIntoViewIfNeeded();
      await page.screenshot({path:`archive-browser-results/${name}-atlas-3d-link.png`});
      await atlasMapLink.click();
      await page.frameLocator('[data-map-frame]').locator('#detail .code').filter({hasText:'LI4'}).waitFor({timeout:30000});
      await page.goto(base+'/acupoint-network/standard-atlas/?point=saam-lu-tonify#clinical-explorer');
      await atlas.getByRole('heading',{name:/폐정격/}).waitFor();
      assert.equal(await atlas.getByRole('link',{name:'3D로 보기',exact:true}).count(),0);
      await page.goto(base+'/assets/acupoint-3d/index.html?point=not-a-point');
      await page.locator('#detail .code').filter({hasText:'ST36'}).waitFor();
      const angle=await page.evaluate(()=>window.__acu.cam.theta),box=await page.locator('#gl').boundingBox();
      await page.mouse.move(box.x+box.width*.4,box.y+box.height*.4);await page.mouse.down();await page.mouse.move(box.x+box.width*.55,box.y+box.height*.4,{steps:5});await page.mouse.up();
      assert.notEqual(await page.evaluate(()=>window.__acu.cam.theta),angle);
      await page.locator('#q').fill('missing-no-such-point');assert.equal(await page.locator('#results button').count(),0);
      await page.goto(base+'/assets/acupoint-3d/index.html?mode=pain&region=shoulder&symptom=0');
      await page.locator('#pain-detail h2').filter({hasText:'어깨 통증'}).waitFor();
      assert.equal(await page.evaluate(()=>window.__acu.state.mode),'pain');
      assert.equal(await page.locator('#pain-regions button').count(),16);
      assert.equal(await page.locator('[data-symptom="0"]').getAttribute('aria-expanded'),'true');
      assert.equal(await page.locator('#pain-answer-0 a').first().getAttribute('href'),'/conditions/overhead-shoulder-pain/');
      await page.locator('[data-region="knee"]').focus(); await page.keyboard.press('Enter');
      await page.locator('[data-symptom="0"]').click();
      assert.equal(new URL(page.url()).searchParams.get('region'),'knee');
      await page.reload();
      await page.locator('#pain-detail h2').filter({hasText:'무릎 통증'}).waitFor();
      assert.equal(await page.locator('[data-symptom="0"]').getAttribute('aria-expanded'),'true');
      await page.locator('.mode-switch [data-mode="acu"]').click();
      await page.locator('#detail .code').waitFor({state:'visible'});
      assert.equal(new URL(page.url()).searchParams.has('mode'),false);
      await page.locator('.mode-switch [data-mode="pain"]').click();
      await page.locator('[data-view="full"]').click();
      await page.locator('#stage').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>Math.abs(window.__acu.cam.theta)<0.001 && window.__acu.cam.dist>300);
      const shoulder=await page.evaluate(()=>{
        const p=new THREE.Vector3(20,138,1).project(window.__acu.camera),b=document.getElementById('gl').getBoundingClientRect();
        return {x:b.left+(p.x+1)/2*b.width,y:b.top+(1-p.y)/2*b.height};
      });
      await page.mouse.click(shoulder.x,shoulder.y);
      await page.locator('#pain-detail h2').filter({hasText:'어깨 통증'}).waitFor();
      await page.locator('[data-symptom="0"]').click();
      await page.screenshot({path:`archive-browser-results/${name}-pain-symptoms.png`});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('[data-region="abdomen"]').focus(); await page.keyboard.press('Enter');
      const abdominalText = await checkAbdominalSafety(page.locator('#pain-detail'));
      assert(await page.locator('#pain-detail').evaluate(el=>el.querySelector('.pain-safety').compareDocumentPosition(el.querySelector('.pain-symptoms')) & Node.DOCUMENT_POSITION_FOLLOWING));
      for (let i=0;i<3;i++) await page.locator('[data-symptom="0"]').click();
      assert.equal(await checkAbdominalSafety(page.locator('#pain-detail')), abdominalText);
      await page.locator('.pain-safety').scrollIntoViewIfNeeded();
      await page.screenshot({path:`archive-browser-results/${name}-pain-abdomen.png`});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('[data-region="neck"]').click();
      assert.equal(await page.locator('#pain-detail .pain-safety').count(),0);
      await page.locator('#stage').scrollIntoViewIfNeeded();
      const abdomen=await page.evaluate(()=>{
        const p=new THREE.Vector3(0,110,11).project(window.__acu.camera),b=document.getElementById('gl').getBoundingClientRect();
        return {x:b.left+(p.x+1)/2*b.width,y:b.top+(1-p.y)/2*b.height};
      });
      await page.mouse.click(abdomen.x,abdomen.y);
      await page.locator('#pain-detail h2').filter({hasText:'배·아랫배 통증'}).waitFor();
      await checkAbdominalSafety(page.locator('#pain-detail'));
      console.log(`${name}: abdominal safety and model picking passed; checking reload`);
      // Selecting the region already writes this exact URL with replaceState.
      // Force a new document instead of navigating to that same history entry;
      // the following UI checks still wait for the real WebGL initialization.
      assert.equal(page.url(),base+'/assets/acupoint-3d/index.html?mode=pain&region=abdomen');
      await page.reload({waitUntil:'domcontentloaded'});
      await page.locator('#pain-detail h2').filter({hasText:'배·아랫배 통증'}).waitFor();
      assert.equal(await checkAbdominalSafety(page.locator('#pain-detail')), abdominalText);
      await page.locator('.pain-safety a').click();
      await page.waitForURL('**/conditions/abdominal-pain/#_2');
      assert.equal(await page.locator('h2#_2').innerText(), '지금 어디에서 진료받아야 하나요?¶');
      await page.goto(base+'/assets/acupoint-3d/index.html?mode=pain&region=abdomen');
      await page.locator('#pain-detail h2').filter({hasText:'배·아랫배 통증'}).waitFor();
      await page.locator('[data-region="lowback"]').click();
      await page.locator('[data-pain-focus]').click();
      await page.waitForFunction(()=>Math.abs(Math.abs(window.__acu.cam.theta)-Math.PI)<0.001);
      await page.locator('#stage').scrollIntoViewIfNeeded();
      await page.screenshot({path:`archive-browser-results/${name}-pain-back.png`});
      await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('unavailable'))}}));
      await page.locator('#share-point').click();
      assert.equal(new URL(await page.locator('#share-fallback').inputValue()).searchParams.get('region'),'lowback');
      console.log(`${name}: safety reload passed; checking 13 appended symptom routes`);
      // Verify every appended symptom route on mobile and desktop.
      for(const [region,index,expected] of [
        ['jaw',3,'/conditions/temporomandibular-disorder/'],
        ['shoulder',3,'/conditions/rotator-cuff-pain/'],
        ['elbow',3,'/nerve-entrapment/ulnar-entrapment/'],
        ['wrist',4,'/conditions/wrist-pain/#tfcc'],
        ['wrist',5,'/conditions/rheumatoid-arthritis/'],
        ['chest',3,'/conditions/intercostal-neuralgia/'],
        ['abdomen',3,'/conditions/ibs/'],
        ['thigh',3,'/nerve-entrapment/meralgia-paresthetica/'],
        ['knee',3,'/conditions/knee-pain/#swelling-locking-giving-way'],
        ['knee',4,'/conditions/knee-pain/#swelling-locking-giving-way'],
        ['calf',3,'/conditions/leg-heaviness/#claudication'],
        ['ankle',3,'/nerve-entrapment/tarsal-tunnel/'],
        ['foot',3,'/nerve-entrapment/tarsal-tunnel/']
      ]){
        await page.goto(base+`/assets/acupoint-3d/index.html?mode=pain&region=${region}&symptom=${index}`);
        await page.locator(`[data-symptom="${index}"][aria-expanded="true"]`).waitFor();
        const link=page.locator(`#pain-answer-${index} a`).first();
        assert.equal(await link.getAttribute('href'),expected);
        await link.click();
        const destination=new URL(expected,base);
        await page.waitForURL(url=>url.pathname===destination.pathname && url.hash===destination.hash);
        await page.locator('main h1').waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),region+' document overflow');
      }
      await page.goto(base+'/assets/acupoint-3d/index.html?mode=pain&region=hip&symptom=3');
      await page.locator('[data-symptom="3"][aria-expanded="true"]').waitFor();
      const lateralLink=page.locator('#pain-answer-3 a');
      assert.equal(await lateralLink.getAttribute('href'),'/conditions/hip-pain/#lateral-hip-rehab');
      await lateralLink.click();
      await page.waitForURL(url=>url.pathname==='/conditions/hip-pain/' && url.hash==='#lateral-hip-rehab');
      await page.locator('#lateral-hip-rehab').waitFor({state:'attached'});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.goto(base+'/assets/acupoint-3d/index.html?mode=pain&region=hip&symptom=2');
      await page.locator('[data-symptom="2"][aria-expanded="true"]').waitFor();
      assert.equal(await page.locator('#pain-answer-2 a').getAttribute('href'),'/conditions/pelvic-pain/');
      await page.goto(base+'/acupoint-network/3d-map/');
      const painFrame=page.frameLocator('[data-map-frame]');
      await painFrame.locator('.mode-switch [data-mode="acu"][aria-pressed="true"]').waitFor();
      await painFrame.locator('.mode-switch [data-mode="pain"]').click();
      await painFrame.locator('[data-region="shoulder"]').click();
      await painFrame.locator('[data-symptom="0"]').click();
      await page.waitForURL(url=>url.searchParams.get('region')==='shoulder' && url.searchParams.get('symptom')==='0');
      // Parent routing must accept selections beyond the old four-item limit.
      for(const [region,index] of [['wrist',5],['knee',4]]){
        await painFrame.locator(`[data-region="${region}"]`).click();
        await painFrame.locator(`[data-symptom="${index}"]`).click();
        await page.waitForURL(url=>url.searchParams.get('region')===region && url.searchParams.get('symptom')===String(index));
        const wide=new URL(await page.locator('[data-map-direct]').getAttribute('href'),base);
        assert.equal(wide.searchParams.get('symptom'),String(index));
      }

      await page.reload();
      await page.frameLocator('[data-map-frame]').locator('.mode-switch [data-mode="acu"][aria-pressed="true"]').waitFor();
      assert.equal(new URL(page.url()).searchParams.has('mode'),false);
      await page.frameLocator('[data-map-frame]').locator('.mode-switch [data-mode="pain"]').click();
      await page.frameLocator('[data-map-frame]').locator('[data-region="shoulder"]').click();
      await page.frameLocator('[data-map-frame]').locator('.mode-switch [data-mode="acu"]').click();
      await page.waitForURL(url=>url.searchParams.has('point') && !url.searchParams.has('mode'));
      assert.deepEqual(errors,[]);
      await context.close();
    }
    for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
      const page=await browser.newPage({viewport});
      await page.route('**/acupoint-3d/model.json',route=>route.abort());
      await page.goto(base+'/assets/acupoint-3d/index.html');
      await page.locator('#loading a').filter({hasText:'2D 경혈 아틀라스'}).waitFor();
      assert.equal(await page.locator('#loading a').getAttribute('href'),'/acupoint-network/standard-atlas/');
      assert.equal(await page.locator('#pain-detail>details').count(),16);
    assert.equal(await page.locator('#pain-detail a[href="/nerve-entrapment/ulnar-entrapment/"]').count(),1);
    assert.equal(await page.locator('#pain-detail a[href="/nerve-entrapment/tarsal-tunnel/"]').count(),2);
      const abdomen=page.locator('#pain-detail>details').filter({has:page.locator('summary', {hasText:'배·아랫배'})});
      await abdomen.locator('summary').click();
      await checkAbdominalSafety(abdomen);
      assert.equal(await abdomen.locator('.pain-answer').evaluate(el=>el.firstElementChild.className), 'pain-safety');
      await abdomen.locator('.pain-safety').scrollIntoViewIfNeeded();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:`archive-browser-results/${viewport.width}-pain-abdomen-fallback.png`});
      await abdomen.locator('.pain-safety a').click();
      await page.waitForURL('**/conditions/abdominal-pain/#_2');
      assert(await page.locator('h2#_2').count());
      await page.close();
    }
    console.log('3D map: mobile/desktop WebGL, default acupoint start, explicit pain switch, search, filters, layers, permalinks, daily point, layout and fallback passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
