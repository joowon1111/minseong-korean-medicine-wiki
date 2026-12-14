const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {regions,classify}=require('../docs/assets/acupoint-3d/pain.js');

test('each region has an accessible document route and symmetric model selection',()=>{
  assert.equal(new Set(regions.map(r=>r.id)).size,16);
  for(const region of regions){
    const [x,y,z]=region.at;
    assert.equal(classify({x,y,z}),region.id,region.id);
    assert.equal(classify({x:-x,y,z}),region.id,'opposite side '+region.id);
    assert(region.symptoms.length>=3);
    const links=[{href:'/conditions/'+region.guide+'/'}].concat(region.symptoms.flatMap(s=>s.links));
    for(const link of links){
      assert.match(link.href,/^\/(conditions|nerve-entrapment)\/[a-z0-9-]+\/(#[a-z0-9_-]+)?$/);
      const [route,anchor]=link.href.split('#');
      const target=path.join(__dirname,'../docs',route.slice(1,-1)+'.md');
      if(anchor) { const source=fs.readFileSync(target,'utf8'); assert(source.includes('id="'+anchor+'"') || source.includes('{#'+anchor+'}'),link.href); }
      assert(fs.existsSync(target),link.href);
    }
  }
});

test('model navigation distinguishes front/back and distal limb zones',()=>{
  for(const [point,expected] of [
    [[0,129,11],'chest'],[[0,125,-12],'back'],
    [[0,110,11],'abdomen'],[[0,107,-10],'lowback'],
    [[20,138,1],'shoulder'],[[26,112,-3],'elbow'],
    [[28,89,1],'wrist'],[[9,45,3],'knee'],
    [[8,26,-10],'calf'],[[4,8,-6],'ankle'],[[8,5,5],'foot']
  ]) assert.equal(classify({x:point[0],y:point[1],z:point[2]}),expected);
});

// Numeric symptom URLs are shared by readers: preserve the three original routes.
test('hip symptom routes remain stable when lateral pain is appended',()=>{
  const hip=regions.find(r=>r.id==='hip');
  assert.deepEqual(hip.symptoms.slice(0,3).map(s=>s.links[0].href),[
    '/conditions/buttock-pain/','/conditions/hip-pain/','/conditions/pelvic-pain/'
  ]);
  assert.equal(hip.symptoms[3].links[0].href,'/conditions/hip-pain/#lateral-hip-rehab');
});

// Published symptom indices identify existing links shared by readers.
test('all published symptom indices keep their destinations after regional additions',()=>{
  const published={
    "head": [["/conditions/migraine/"],["/conditions/tension-headache/"],["/conditions/cervicogenic-headache/","/conditions/occipital-neuralgia/"]],
    "jaw": [["/conditions/temporomandibular-disorder/"],["/conditions/jaw-clenching-bruxism/"],["/conditions/trigeminal-neuralgia/","/conditions/facial-pain/"]],
    "neck": [["/conditions/neck-pain/"],["/conditions/cervical-disc-herniation/","/conditions/arm-numbness/","/conditions/thoracic-outlet-symptoms/"],["/conditions/traffic-accident-sequelae/"]],
    "shoulder": [["/conditions/overhead-shoulder-pain/","/conditions/rotator-cuff-pain/"],["/conditions/frozen-shoulder/"],["/conditions/shoulder-pain/"]],
    "elbow": [["/conditions/tennis-elbow/"],["/conditions/golfer-elbow/"],["/conditions/arm-numbness/","/conditions/thoracic-outlet-symptoms/"]],
    "wrist": [["/conditions/wrist-pain/"],["/conditions/dequervain/"],["/conditions/carpal-tunnel/"],["/conditions/trigger-finger/"]],
    "back": [["/conditions/thoracic-back-pain/","/conditions/scapular-pain/"],["/conditions/intercostal-neuralgia/"],["/conditions/shingles/"]],
    "chest": [["/conditions/chest-tightness/"],["/conditions/intercostal-neuralgia/","/conditions/thoracic-back-pain/"],["/conditions/flank-pain/"]],
    "abdomen": [["/conditions/abdominal-pain/"],["/conditions/dyspepsia/"],["/conditions/dysmenorrhea/"]],
    "lowback": [["/conditions/low-back-pain/"],["/conditions/lumbar-disc-herniation/","/conditions/sciatica/"],["/conditions/standing-leg-back-pain/","/conditions/lumbar-spinal-stenosis/"],["/conditions/low-back-pain-sitting/"]],
    "hip": [["/conditions/buttock-pain/","/conditions/piriformis-syndrome/"],["/conditions/hip-pain/"],["/conditions/pelvic-pain/"],["/conditions/hip-pain/#lateral-hip-rehab"]],
    "thigh": [["/conditions/thigh-pain/"],["/conditions/hamstring-tightness/"],["/conditions/sciatica/"]],
    "knee": [["/conditions/stairs-knee-pain/"],["/conditions/squatting-knee-pain/"],["/conditions/knee-pain/"]],
    "calf": [["/conditions/calf-cramp/"],["/conditions/leg-heaviness/","/conditions/leg-swelling-evening/"],["/conditions/sciatica/"]],
    "ankle": [["/conditions/ankle-pain/"],["/conditions/ankle-instability/"],["/conditions/achilles-pain/"]],
    "foot": [["/conditions/morning-first-step-foot-pain/","/conditions/plantar-fasciitis/"],["/conditions/heel-pain/"],["/conditions/foot-numbness/"]]
  };
  for(const region of regions) assert.deepEqual(region.symptoms.slice(0,published[region.id].length).map(s=>s.links.map(l=>l.href)),published[region.id],region.id);
});


test('parent routing accepts every region symptom while preserving origin and default-mode checks',()=>{
  const vm=require('node:vm');
  const script=fs.readFileSync(path.join(__dirname,'../docs/assets/acupoint-3d/launch.js'),'utf8');
  const events=new Map(),elements=Object.fromEntries(['data-map-frame','data-map-start','data-map-fullscreen','data-map-direct','data-map-status'].map(k=>[k,{hidden:false,addEventListener(){}}]));
  const frame=elements['data-map-frame'];frame.contentWindow={};frame.dataset={};frame.hasAttribute=k=>k==='src' && !!frame.src;
  const root={isConnected:true,querySelector:selector=>elements[selector.slice(1,-1)]||null};
  const location={origin:'https://wiki.minseong.co.kr',href:'https://wiki.minseong.co.kr/acupoint-network/3d-map/?mode=pain&region=wrist&symptom=5'};
  vm.runInNewContext(script,{
    document:{readyState:'complete',querySelectorAll:()=>[root]},
    window:{addEventListener:(name,handler)=>events.set(name,handler),removeEventListener(){}},
    location,URL,history:{replaceState:(_a,_b,url)=>{location.href=String(url)}}
  });
  assert.equal(new URL(frame.src).searchParams.has('mode'),false,'initial view stays acupoints');
  assert.equal(frame.dataset.painRegion,'wrist');
  assert.equal(frame.dataset.painSymptom,'5');
  assert.equal(new URL(location.href).searchParams.has('mode'),false);
  const message=events.get('message');
  for(const region of regions) for(let index=0;index<region.symptoms.length;index++){
    message({origin:location.origin,source:frame.contentWindow,data:{type:'minseong-pain-select',region:region.id,symptom:index}});
    const current=new URL(location.href),direct=new URL(elements['data-map-direct'].href);
    assert.equal(current.searchParams.get('region'),region.id);
    assert.equal(current.searchParams.get('symptom'),String(index));
    assert.equal(direct.searchParams.get('symptom'),String(index));
  }
  const valid=location.href;
  const data={type:'minseong-pain-select',region:'wrist',symptom:5};
  message({origin:'https://example.com',source:frame.contentWindow,data});assert.equal(location.href,valid);
  message({origin:location.origin,source:{},data});assert.equal(location.href,valid);
  for(const symptom of [-2,1.5,'5',NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    message({origin:location.origin,source:frame.contentWindow,data:{...data,symptom}});assert.equal(location.href,valid);
  }
  message({origin:location.origin,source:frame.contentWindow,data:{...data,region:'unknown'}});assert.equal(location.href,valid);
  message({origin:location.origin,source:frame.contentWindow,data:{type:'minseong-acupoint-select',code:'ST36'}});
  assert.equal(new URL(location.href).searchParams.get('point'),'ST36');
  assert.equal(new URL(location.href).searchParams.has('mode'),false);
});
