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
      assert.match(link.href,/^\/conditions\/[a-z0-9-]+\/(#[a-z0-9-]+)?$/);
      const [route,anchor]=link.href.split('#');
      const target=path.join(__dirname,'../docs',route.slice(1,-1)+'.md');
      if(anchor) assert(fs.readFileSync(target,'utf8').includes('id="'+anchor+'"'),link.href);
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
