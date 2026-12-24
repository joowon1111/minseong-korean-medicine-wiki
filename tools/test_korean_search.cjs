// Browser-event regression checks for the independent Korean search panel.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const script = fs.readFileSync(path.join(__dirname, '../docs/assets/korean-search-185.js'), 'utf8');
const rows = [
  { title: '불면', url: '/conditions/insomnia/', keywords: ['수면'], text: '불면 수면 잠', boost: 20 },
  { title: '비염', url: '/conditions/rhinitis/', keywords: ['코막힘'], text: '비염 코막힘', boost: 20 },
  { title: '족삼리 ST36', url: '/acupoints/st36/', keywords: ['ST36'], text: '족삼리', boost: 8 },
  { title: '불면 관련 연구', url: '/research/sleep/', keywords: [], text: '수면 불면', boost: 10 },
];

const resultUrls = (b) => [...b.panel.innerHTML.matchAll(/class="ms-ksearch-item" href="([^"]+)"/g)].map(m => m[1]);

test('phlegm and qi formula source questions reach existing detailed sections with spacing variants', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'phlegm-qi-source-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [query,url] of [
      ['청열이진탕 구성','/formulas/erchen-tang/'],
      ['청열이진탕 심씨 번위','/formulas/erchen-tang/'],
      ['목향순기산 구성','/formulas/xiangsha-liujunzi-tang/'],
      ['청훈화담탕 구성','/conditions/dizziness/']]) {
      for(const q of [query,query.replace(/\s/g,'')]) {
        await b.enter(q);
        assert.equal(resultUrls(b)[0],url,q);
      }
    }
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('menstrual formula source questions reach existing detailed sections with spacing variants', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'menstrual-source-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [query,url] of [
      ['조경종옥탕 고금의감','/formulas/tiaojing-zhongyu-tang/'],
      ['조경종옥탕 출전별 구성','/formulas/tiaojing-zhongyu-tang/'],
      ['애부난궁환 구성','/formulas/bareun-formulary/'],
      ['청열조혈탕 구성','/conditions/dysmenorrhea/']]) {
      for(const q of [query,query.replace(/\s/g,'')]) {
        await b.enter(q);
        assert.equal(resultUrls(b)[0],url,q);
      }
    }
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('source variant questions and spacing variants reach the precise formula article', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'source-variant-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [query,url] of [
      ['오령산 구성','/formulas/wuling-san/'],
      ['오령산 상대 용량비','/formulas/wuling-san/'],
      ['오령산 출전별 배합비','/formulas/wuling-san/'],
      ['오령산 도량형','/formulas/wuling-san/'],
      ['소건중탕 감초 대조','/formulas/xiaojianzhong-tang/'],
      ['영계출감탕 상대 용량비','/formulas/linggui-zhugan-tang/'],
      ['갈근탕 상대 용량비','/formulas/gegen-tang/'],
      ['반하후박탕 상대 용량비','/formulas/banxia-houpo-tang/'],
      ['계지탕 상대 용량비','/formulas/guizhi-tang/'],
      ['소건중탕 상대 용량비','/formulas/xiaojianzhong-tang/'],
      ['작약감초탕 상대 용량비','/formulas/shaoyao-gancao-tang/'],
      ['황련탕 장결고','/formulas/huanglian-tang-wanbing/'],
      ['옥병풍산 생강 대조','/formulas/yupingfeng-san/'],
      ['불수산 매회량','/formulas/bulsu-san/'],
      ['삼소음 목향','/formulas/renshen-suyin/']]) {
      for(const q of [query,query.replace(/\s/g,'')]) {
        await b.enter(q);
        assert.equal(resultUrls(b)[0],url,q);
      }
    }
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('mixed fatigue questions reach assessment comparison with spacing variants', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'mixed-deficiency-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const query of ['기혈양허 기음양허 차이','피로 어지럼 입마름 비교','피곤하고 입이 마를 때']) {
      for(const text of [query,query.replace(/\s/g,'')]) {
        await b.enter(text);
        assert.equal(resultUrls(b)[0],'/diagnostics/differentials/qi-vs-blood-vs-qi-blood/',text);
      }
    }
    const row=archive.find(r=>r.url==='/diagnostics/differentials/qi-vs-blood-vs-qi-blood/');
    assert.match(row.text,/출혈 이력/);
    assert.match(row.text,/발한 뒤 소모/);
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('four deficiency assessment queries reach the comparison and validated instruments', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'deficiency-assessment-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const query of ['기허 혈허 음허 양허 비교','기허혈허음허양허비교','기혈음양허 평가','기혈 음양허 평가','QBYY-Q']){
      await b.enter(query);
      assert.equal(resultUrls(b)[0],'/diagnostics/qi-blood-fluid-patterns/',query);
    }
    const row=archive.find(r=>r.url==='/diagnostics/qi-blood-fluid-patterns/');
    assert.match(row.text,/32개 문항/);
    assert.match(row.text,/판정이 불일치/);
    assert.match(row.text,/생리학적 기전/);
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('Sasang ontology queries and all nine predicates reach the complete AI retrieval guide', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sasang-ontology-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], {cwd: root});
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ok: true, json: async () => archive}));
    for (const query of ['사상의학 온톨로지', '사상 의학 온톨로지',
      '사상체질 관계 조회', '사상 체질 관계 조회']) {
      await b.enter(query);
      assert.equal(resultUrls(b)[0], '/ai/site-structure/', query);
    }
    for (const predicate of ['patternOfConstitution', 'formulaOfConstitution',
      'learningGroupOfConstitution', 'isSubpatternOf', 'hasTraditionalPhysiology',
      'considersOrdinarySymptom', 'hasSasangLocation', 'hasSasangCourse',
      'hasHistoricalFormulaContext']) {
      await b.enter(predicate);
      assert.ok(resultUrls(b).slice(0, 3).includes('/ai/site-structure/'), predicate);
      assert.ok(resultUrls(b).slice(0, 3).includes('/network/'), predicate);
    }
  } finally {fs.rmSync(folder, {recursive: true, force: true});}
});

test('symptom explorer is reachable in the generated index with spacing variants', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'symptom-explorer-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], {cwd: root});
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ok: true, json: async () => archive}));
    for (const query of ['증상 기반 한약 탐색', '증상기반한약탐색']) {
      await b.enter(query);
      assert.equal(resultUrls(b)[0], '/symptom-herbal-guide/', query);
    }
  } finally {fs.rmSync(folder, {recursive: true, force: true});}
});

test('core formula names and spacing variants reach their detailed source pages', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'four-formula-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for (const [slug, queries] of [
      ['banxia-baizhu-tianma-tang', ['반하백출천마탕', '반하 백출 천마탕', '반하백출천마탕 구성']],
      ['tianwang-buxin-dan', ['천왕보심단', '천왕 보심단', '천왕보심단 구성']],
      ['chaihu-shugan-san', ['시호소간산', '시호 소간산', '시호소간산 구성']],
      ['jiawei-wendan-tang', ['가미온담탕', '가미 온담탕', '가미온담탕 구성']],
      ['yukwul-tang', ['육울탕', '육울 탕', '육울탕 구성']],
      ['yueju-wan', ['월국환', '월국 환', '월국환 구성']],
      ['fenxin-qiyin', ['분심기음', '분심 기음', '분심기음 구성']],
      ['samchul-geonbi-tang', ['삼출건비탕', '삼출 건비탕', '삼출건비탕 구성']],
      ['xiangsha-liujunzi-tang', ['향사육군자탕', '향사 육군자탕', '향사육군자탕 구성']],
      ['xiangsha-pingwei-san', ['향사평위산', '향사 평위산', '향사평위산 구성']],
      ['renshen-yangwei-tang', ['인삼양위탕', '인삼 양위탕', '인삼양위탕 구성']],
      ['daotan-tang', ['도담탕', '도담 탕', '도담탕 구성']],
      ['yigan-san', ['억간산', '억간 산', '억간산 구성']],
      ['baohe-wan', ['보화환', '보화 환', '보화환 구성']],
      ['jeongjeon-gami-ijin-tang', ['정전가미이진탕', '정전 가미 이진탕', '정전가미이진탕 구성']],
    ]) for (const query of queries) {
      await b.enter(query);
      assert.equal(resultUrls(b)[0], '/formulas/'+slug+'/', query);
    }
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('generated index resolves blood-tonifying formula aliases and treatment questions to their representative pages', async () => {
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'blood-treatment-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [url,queries] of [
      ['/formulas/bazhen-tang/',['팔물탕','팔 물 탕','팔진탕','팔 진 탕','八物湯','八珍湯','八 珍 湯','팔진탕 구성']],
      ['/formulas/siwu-tang/',['사물탕','사물 탕','四物湯']],
      ['/formulas/shi-quan-da-bu-tang/',['십전대보탕','십전 대보탕','十全大補湯']],
      ['/pattern-treatment/blood-deficiency/',['혈허 치법','혈 허 치 법','혈허 보혈','기혈양허 치법','기혈 양허 치법','기혈양허 기혈쌍보','보혈 기혈쌍보']],
      ['/diagnostics/blood-deficiency/',['혈허']],
      ['/diagnostics/patterns/qi-blood-deficiency/',['기혈양허']],
      ['/herbs/categories/blood/',['보혈']],
      ['/formulas/jaeum-geonbi-tang/',['자음건비탕']],
    ]) for(const query of queries){
      await b.enter(query);
      assert.equal(resultUrls(b)[0],url,query);
      assert.equal(new Set(resultUrls(b)).size,resultUrls(b).length,query);
    }
    // An authored short alias does not force a longer research question to it.
    await b.enter('팔진탕 논문');
    assert.notEqual(resultUrls(b)[0],'/formulas/bazhen-tang/');
    assert.ok(resultUrls(b).includes('/formulas/bazhen-tang/'));
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});

test('the complete current archive ranks representative pages first for authored queries', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pain-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], {cwd: root});
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ok: true, json: async () => archive}));
    for (const [slug, queries] of [
      ['low-back-pain', ['허리통증', '허리 통증', '요통', '허리가 아파요', '허리 아픔']],
      ['neck-pain', ['목통증', '목 통증', '경항통', '뒷목통증', '목결림', '목이 아파요']],
      ['shoulder-pain', ['어깨통증', '어깨 통증', '견비통', '어깨결림', '어깨가 아파요']],
    ]) {
      for (const query of queries) {
        await b.enter(query);
        assert.equal(resultUrls(b)[0], `/conditions/${slug}/`, query);
        assert.equal(new Set(resultUrls(b)).size, resultUrls(b).length, query);
      }
    }
    // Route spelling and spacing variants to their representative pages.
    for (const [url, queries] of [
      ['/conditions/belching/', ['트림', '트름', '잦은트림', '식후 트림', '신트림', '트림이 자주 나오는 이유', '위상부 트림', '위상부트림']],
      ['/formulas/liuwei-dihuang-wan/', ['육미지황환', '육미지황탕', '육미 지황탕', '육미']],
      ['/formulas/bawei-dihuang-wan/', ['팔미지황환', '팔미지황탕', '팔미 지황탕', '팔미', '팔미지화탕']],
      ['/formulas/baenongsan-geup-tang/', ['배농산급탕', '배농산 급탕', '배농산', '배농탕', '排膿散及湯']],
      ['/formulas/wuwei-xiaodu-yin/', ['오미소독음', '오미 소독음']],
      ['/formulas/shiwei-baidu-tang/', ['십미패독탕', '십미 패독탕']],
      ['/conditions/skin-abscess/', ['피부농양', '피부 농양', '종기', '모낭염', '조갑주위염']],
      ['/conditions/periodontal-abscess/', ['치주농양', '치주 농양', '잇몸 고름']],
    ]) {
      for (const query of queries) {
        await b.enter(query);
        assert.equal(resultUrls(b)[0], url, query);
      }
    }
    // A broad symptom hub must not replace the intent of a named disease.
    for (const [query, url] of [['오십견', '/conditions/frozen-shoulder/'],
      ['허리디스크', '/conditions/lumbar-disc-herniation/'],
      ['목디스크', '/conditions/cervical-disc-herniation/']]) {
      await b.enter(query);
      assert.notEqual(resultUrls(b)[0], '/conditions/shoulder-pain/', query);
      assert.ok(resultUrls(b).includes(url), query);
    }
  } finally {
    fs.rmSync(folder, {recursive: true, force: true});
  }
});

test('authored primary queries outrank exact duplicate titles only for the whole query', async () => {
  const b = browser(async () => ({ok: true, json: async () => [
    {title: '허리통증 상세 안내', url: '/conditions/low-back-pain/', primary_queries: ['허리통증'], text: ''},
    {title: '허리통증', url: '/legacy/', text: '허리통증', boost: 9999},
    {title: '허리통증 약침 연구', url: '/research/specific/', text: '허리통증'},
  ]}));
  await b.enter('허리 통증');
  assert.equal(resultUrls(b)[0], '/conditions/low-back-pain/');
  await b.enter('허리통증 약침 연구');
  assert.equal(resultUrls(b)[0], '/research/specific/');
});

test('broad research queries put the evidence hub before even an exact-title match', async () => {
  for (const query of ['연구', '논문', '임상 근거', '연구·근거', '논 문 검색', '한약 논문', '침치료 연구',
    '한의학 치료효과', '일본 한약 연구', 'KAMPO 논문', 'ＲＥＳＥＡＲＣＨ', 'evidence', 'PubMed', 'RCT']) {
    const b = browser(async () => ({ ok: true, json: async () => [
      { title: query, url: '/research/exact/', text: query, boost: 20 },
      { title: '연구·근거 안내', url: '/portal/evidence/', text: '연구 근거' },
      { title: '무관한 자료', url: '/unrelated/', text: '일정 위치' },
    ] }));
    await b.enter(query);
    assert.deepEqual(resultUrls(b), ['/portal/evidence/', '/research/exact/'], query);
  }
});

test('specific paper, condition and formula queries retain their own first result', async () => {
  for (const query of ['공진단 논문', '편두통 연구', '육군자탕 임상근거', '연구윤리', '연구계획', 'PMID 39095596', '10.1002/tkm2.1438', '족삼리']) {
    const b = browser(async () => ({ ok: true, json: async () => [
      { title: '연구·근거 안내', url: '/portal/evidence/', keywords: [query], text: query },
      { title: query, url: '/research/specific/', text: query, boost: 10 },
    ] }));
    await b.enter(query);
    assert.equal(resultUrls(b)[0], '/research/specific/', query);
    assert.ok(resultUrls(b).includes('/portal/evidence/'), query);
  }
});

test('research priority does not create a dead link when the hub is absent', async () => {
  const b = browser(async () => ({ ok: true, json: async () => [
    { title: '논문', url: '/research/', text: '논문' },
  ] }));
  await b.enter('논문');
  assert.deepEqual(resultUrls(b), ['/research/']);
});

test('generated archive index surfaces the hub and keeps detailed research accessible', async () => {
  const archive = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/assets/korean-search-index.json'), 'utf8'));
  const b = browser(async () => ({ ok: true, json: async () => archive }));
  for (const query of ['연구', '논문', '임상근거', '한약 논문', '침치료 연구', '일본 한약 연구', 'PubMed']) {
    await b.enter(query);
    const urls = resultUrls(b);
    assert.equal(urls[0], '/portal/evidence/', query);
    assert.equal(new Set(urls).size, urls.length, query);
    assert.ok(urls.length > 1, query);
  }
  await b.enter('공진단');
  assert.equal(resultUrls(b)[0], '/conditions/gongjin-dan-guide/');
  assert.ok(resultUrls(b).includes('/formulas/gongjin-dan/'));
});

function browser(fetchImpl = async () => ({ ok: true, json: async () => rows }), globals = {}) {
  const listeners = {};
  const classes = new Set();
  const keyListeners = [];
  const subscriptions = [];
  const attributes = {};
  const input = { value: '', dataset: {}, getAttribute: name => attributes[name] || null,
    setAttribute: (name, value) => { attributes[name] = value; },
    addEventListener: (name, fn) => { listeners[name] = fn; } };
  let panel;
  const nodes = new Map();
  const requests = [];
  const document = {
    baseURI: 'https://wiki.minseong.co.kr/conditions/insomnia/',
    querySelector: (selector) => selector === '.md-search__input' ? input : { appendChild: (node) => { nodes.set(node.id, node); if (node.id === 'ms-ksearch-panel') panel = node; } },
    getElementById: id => nodes.get(id),
    createElement: () => ({ hidden: false, innerHTML: '', attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; }, addEventListener() {} }),
    documentElement: { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } },
    addEventListener(name, fn) { if (name === "keydown") keyListeners.push(fn); },
  };
  vm.runInNewContext(script, {
    ...globals, document, setTimeout: (fn) => fn(), console: { error() {} },
    document$: { subscribe: (fn) => subscriptions.push(fn) },
    fetch: (...args) => { requests.push(args); return fetchImpl(...args); },
  });
  return {
    input, requests, classes, keyListeners, subscriptions, nodes, attributes,
    escape() { keyListeners.forEach((fn) => fn({ key: "Escape" })); },
    navigate() { input.dataset = {}; subscriptions.forEach((fn) => fn()); },
    get panel() { return panel; },
    async enter(value) { input.value = value; await listeners.input(); },
    async focus() { await listeners.focus(); },
  };
}

test('page visit and empty focus do not download the index or show a panel', async () => {
  const b = browser();
  await b.focus();
  await b.enter('   ');
  assert.equal(b.requests.length, 0);
  assert.equal(b.panel.hidden, true);
});

test('nested-page searches share one root-relative index and preserve exact-title ranking', async () => {
  const b = browser();
  await b.enter('불면');
  assert.equal(b.requests[0][0], '/assets/korean-search-index.json');
  assert.ok(b.panel.innerHTML.indexOf('/conditions/insomnia/') < b.panel.innerHTML.indexOf('/research/sleep/'));
  await b.enter('비염');
  assert.match(b.panel.innerHTML, /href="\/conditions\/rhinitis\/"/);
  assert.doesNotMatch(b.panel.innerHTML, /href="\/conditions\/insomnia\/"/);
  assert.equal(b.requests.length, 1);
});

test('patient expressions, spacing and full-width Latin characters still match', async () => {
  const b = browser();
  for (const [query, url] of [
    ['잠이 안 와요', '/conditions/insomnia/'],
    ['코가 막혀요', '/conditions/rhinitis/'],
    ['족삼리ＳＴ３６', '/acupoints/st36/'],
  ]) {
    await b.enter(query);
    assert.ok(b.panel.innerHTML.includes(`href="${url}"`), query);
  }
});

test('primary names with Hanja rank ahead of derived names regardless of keyword boosts', async () => {
  const b = browser(async () => ({ ok: true, json: async () => [
    { title: '황련해독탕(黃連解毒湯)', url: '/formulas/huanglian-jiedu-tang/', keywords: ['황련'], text: '황련', boost: 20 },
    { title: '황련(黃連)', url: '/herbs/coptis/', text: '황련', boost: 8 },
    { title: '황련·황금 비교', url: '/compare/coptis-scutellaria/', keywords: ['황련'], text: '', boost: 20 },
    { title: '형방도적산（荊防導赤散） 임상 카드', url: '/sasang-formula-cards/hyeongbangdojeok-san/', text: '형방도적산' },
    { title: '형방도적산 활용 연구', url: '/research/hyeongbangdojeok-san/', keywords: ['형방도적산'], text: '형방도적산', boost: 20 },
  ] }));
  for (const [query, url] of [['황련', '/herbs/coptis/'], ['황련해독탕', '/formulas/huanglian-jiedu-tang/'],
    ['형방 도적산', '/sasang-formula-cards/hyeongbangdojeok-san/']]) {
    await b.enter(query);
    assert.equal([...b.panel.innerHTML.matchAll(/class="ms-ksearch-item" href="([^"]+)"/g)][0][1], url, query);
  }
});

test('overlapping queries share the download and only the latest query renders', async () => {
  let finish;
  const b = browser(() => new Promise((resolve) => { finish = resolve; }));
  const first = b.enter('불면');
  const latest = b.enter('비염');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(b.requests.length, 1);
  finish({ ok: true, json: async () => rows });
  await Promise.all([first, latest]);
  assert.match(b.panel.innerHTML, /href="\/conditions\/rhinitis\/"/);
  assert.doesNotMatch(b.panel.innerHTML, /href="\/conditions\/insomnia\/"/);
});

test('clearing a pending query keeps its eventual results hidden', async () => {
  let finish;
  const b = browser(() => new Promise((resolve) => { finish = resolve; }));
  const pending = b.enter('불면');
  await b.enter('');
  finish({ ok: true, json: async () => rows });
  await pending;
  assert.equal(b.panel.hidden, true);
  assert.equal(b.panel.innerHTML, '');
});

test('a temporary failed download can be retried on the next search', async () => {
  let attempts = 0;
  const b = browser(async () => ++attempts === 1
    ? { ok: false, status: 503 }
    : { ok: true, json: async () => rows });
  await b.enter('불면');
  await b.focus();
  assert.equal(attempts, 2);
  assert.match(b.panel.innerHTML, /href="\/conditions\/insomnia\/"/);
});

test('unknown queries show an escaped empty result', async () => {
  const b = browser();
  await b.enter('<없는검색어>');
  assert.match(b.panel.innerHTML, /&lt;없는검색어&gt;/);
  assert.doesNotMatch(b.panel.innerHTML, /class="ms-ksearch-item"/);
});

test('escape cancels a pending render', async () => {
  let finish;
  const b = browser(() => new Promise((resolve) => { finish = resolve; }));
  const pending = b.enter('불면');
  b.escape();
  await new Promise(resolve => setImmediate(resolve));
  finish({ ok: true, json: async () => rows });
  await pending;
  assert.equal(b.panel.hidden, true);
  assert.equal(b.classes.has('ms-ksearch-active'), false);
});

test('instant navigation installs only one global listener and subscription', () => {
  const b = browser();
  for (let n = 0; n < 20; n++) b.navigate();
  assert.equal(b.subscriptions.length, 1);
  assert.equal(b.keyListeners.length, 1);
});

test('invalid rows and executable URLs cannot break or inject search results', async () => {
  const invalid = [null, {}, { ...rows[0], keywords: {} },
    { ...rows[0], primary_queries: '불면' }, { ...rows[0], primary_queries: [null] },
    ...['javascript:alert(1)', 'data:text/html,evil', '//evil.test/', '/\\evil.test/', '/\nevil.test/'].map(url => ({ ...rows[0], url }))];
  const b = browser(async () => ({ ok: true, json: async () => [...invalid, ...rows] }));
  await b.enter('불면');
  assert.match(b.panel.innerHTML, /href="\/conditions\/insomnia\/"/);
  assert.doesNotMatch(b.panel.innerHTML, /evil|javascript:|data:text/);
});

test('HTTP permission failures and corrupt JSON recover on next input', async () => {
  for (const response of [
    { ok: false, status: 403 },
    { ok: true, json: async () => { throw new SyntaxError('bad JSON'); } },
    { ok: true, json: async () => ({ rows: [] }) },
  ]) {
    let attempts = 0;
    const b = browser(async () => ++attempts === 1 ? response : { ok: true, json: async () => rows });
    await b.enter('불면');
    await b.focus();
    assert.equal(attempts, 2);
    assert.match(b.panel.innerHTML, /conditions\/insomnia/);
  }
});

test('empty index and HTML titles/snippets are safe', async () => {
  const empty = browser(async () => ({ ok: true, json: async () => [] }));
  await empty.enter('불면');
  assert.doesNotMatch(empty.panel.innerHTML, /class="ms-ksearch-item"/);
  const b = browser(async () => ({ ok: true, json: async () => [{ ...rows[0], title: '<img>불면', snippet: '<script>bad</script>' }] }));
  await b.enter('불면');
  assert.match(b.panel.innerHTML, /&lt;img&gt;/);
  assert.doesNotMatch(b.panel.innerHTML, /<script>|<img>/);
});

test('compound patient questions expand fatigue, sleep and digestion together', async () => {
  const compoundRows = [
    { title: '잠과 소화 상담', url: '/questions/choice/insomnia-dyspepsia/', keywords: ['불면', '소화불량', '피로'], text: '' },
    { title: '피로 안내', url: '/conditions/chronic-fatigue/', text: '피로 기력저하' },
    { title: '무관한 안내', url: '/unrelated/', text: '일정 위치' },
  ];
  const b = browser(async () => ({ ok: true, json: async () => compoundRows }));
  for (const query of ['피곤하고 잠도 안 오고 소화도 안 돼요', '피곤하고잠도안오고소화도안돼요']) {
    await b.enter(query);
    const urls = [...b.panel.innerHTML.matchAll(/class="ms-ksearch-item" href="([^"]+)"/g)].map(m => m[1]);
    assert.equal(urls[0], '/questions/choice/insomnia-dyspepsia/', query);
    assert.ok(urls.includes('/conditions/chronic-fatigue/'), query);
    assert.ok(!urls.includes('/unrelated/'), query);
  }
});

test('family context in a symptom question surfaces the older-adult guide', async () => {
  const b = browser(async () => ({ ok: true, json: async () => [
    { title: '노인보약·어르신보약', url: '/conditions/elderly-tonic/', keywords: ['식욕저하', '기력저하'], text: '' },
    { title: '소아 식욕저하', url: '/conditions/child-poor-appetite/', text: '식욕저하' },
  ] }));
  await b.enter('부모님이 밥을 못 드시고 기운이 없어요');
  assert.ok(b.panel.innerHTML.indexOf('/conditions/elderly-tonic/') < b.panel.innerHTML.indexOf('/conditions/child-poor-appetite/'));
  assert.match(b.panel.innerHTML, /href="\/conditions\/elderly-tonic\/"/);
});

test('healthy and negated phrases do not expand into symptom aliases', async () => {
  const b = browser(async () => ({ ok: true, json: async () => [
    { title: '불면', url: '/sleep/', text: '불면 수면' },
    { title: '소화불량', url: '/digestion/', text: '소화불량' },
    { title: '피로', url: '/fatigue/', text: '피로 기력저하' },
    { title: '노인', url: '/elderly/', text: '노인 어르신' },
  ] }));
  for (const query of ['잠이잘와요', '소화가잘돼요', '피곤하지않아요', '부모님선물포장']) {
    await b.enter(query);
    assert.doesNotMatch(b.panel.innerHTML, /class="ms-ksearch-item"/, query);
  }
});

test('term matches in titles or keywords survive when the body is empty', async () => {
  for (const row of [
    { title: '불면', keywords: [] },
    { title: '수면 상담', keywords: ['불면증'] },
  ]) {
    const b = browser(async () => ({ ok: true, json: async () => [{ ...row, url: '/guide/', text: '' }] }));
    await b.enter('잠이안와요');
    assert.match(b.panel.innerHTML, /href="\/guide\/"/);
  }
});

test('a compound symptom question keeps the surgery context despite spacing', async () => {
  const b = browser(async () => ({ ok: true, json: async () => [
    { title: '수술 후 회복', url: '/conditions/postoperative-recovery/', text: '식욕저하 피로 기력저하' },
    { title: '피로', url: '/conditions/chronic-fatigue/', text: '식욕저하 피로 기력저하' },
  ] }));
  for (const query of ['수술 후 밥을 못 먹고 기운이 없어요', '수술후밥을못먹고기운이없어요']) {
    await b.enter(query);
    const urls = [...b.panel.innerHTML.matchAll(/class="ms-ksearch-item" href="([^"]+)"/g)].map(m => m[1]);
    assert.equal(urls[0], '/conditions/postoperative-recovery/', query);
  }
});

test('care follow-up questions find the authored guide in the generated archive index', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'followup-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], {cwd: root});
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ok: true, json: async () => archive}));
    const cases = [["normal-tests-persistent-fatigue-guide",["검사는 정상인데 피로와 소화불량이 계속돼요","검사는 정상인데 피곤하고 소화가 안 돼요"]],["sleep-autonomic-guide",["잠은 드는데 새벽마다 깨요","잠은 잘 드는데 새벽에 자꾸 깨요"]],["overhead-shoulder-pain-guide",["어깨 통증이 줄었는데 팔은 여전히 잘 안 올라가요","어깨는 덜 아픈데 팔이 안 올라가요"]],["tonic-fatigue-guide",["보약을 먹으면 어떤 변화를 보고 처방을 조절하나요","보약 먹고 무엇이 좋아지는지 어떻게 보나요"]]];
    for (const [slug, queries] of cases) {
      const expected = '/answer-guides/' + slug + '/';
      const row = archive.find(r => r.url === expected);
      assert.ok(row, expected);
      assert.ok(row.text.length > 300, expected);
      for (const query of queries) {
        for (const variant of [query + '?', query.replace(/\s+/g, '')]) {
          await b.enter(variant);
          assert.equal(resultUrls(b)[0], expected, variant);
          assert.equal(new Set(resultUrls(b)).size, resultUrls(b).length, variant);
        }
      }
    }
  } finally {
    fs.rmSync(folder, {recursive: true, force: true});
  }
});


test('source-specific herb names reach their explanatory pages without merging formula or herb identities', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'herb-name-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], {cwd: root});
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ok: true, json: async () => archive}));
    for (const [url, queries] of [
      ['/herbs/poria/', ['복령', '茯苓', '백복령', '백 복령', '白茯苓', '적복령', '적 복령', '赤茯苓']],
      ['/herbs/cinnamon-bark/', ['육계', '肉桂', '계심', '계 심', '桂心']],
      ['/herbs/white-peony/', ['작약', '芍藥', '백작약', '백 작약', '白芍', '白芍藥']],
      ['/herbs/pinellia/', ['반하', '半夏', '반하곡', '반하 곡', '半夏曲']],
      ['/herbs/poria-spirit/', ['복신']],
      ['/herbs/cinnamon-twig/', ['계지']],
      ['/herbs/red-peony/', ['적작약']],
      ['/herbs/fresh-ginger/', ['생강']],
      ['/herbs/dried-ginger/', ['건강']],
      ['/formulas/suanzaoren-tang/', ['산조인탕']],
      ['/formulas/shaoyao-gancao-tang/', ['작약감초탕']],
    ]) {
      for (const query of queries) {
        await b.enter(query);
        assert.equal(resultUrls(b)[0], url, query);
      }
    }
    const data = JSON.parse(fs.readFileSync(path.join(root, 'data/ontology.json'), 'utf8'));
    const concept = id => data.concepts.find(c => c.id === id);
    // Sharing an explanatory page keeps separate ingredient and processing IDs.
    for (const [first, second] of [['poria', 'white-poria'], ['poria', 'red-poria'],
      ['pinellia', 'pinellia-ferment'], ['white-peony', 'shaoyao-source-name']]) {
      assert.notEqual(concept(first).id, concept(second).id);
      assert.equal(concept(first).page.split('#')[0], concept(second).page.split('#')[0]);
    }
    const herbs = fid => data.statements.filter(s => s.subject === fid && s.predicate === 'containsHerb').map(s => s.object);
    assert.ok(herbs('huoxiang-zhengqi-guofang').includes('pinellia-ferment'));
    assert.ok(!herbs('huoxiang-zhengqi-guofang').includes('pinellia'));
    assert.ok(herbs('suanzaoren-donguibogam').includes('red-poria'));
    assert.ok(!herbs('suanzaoren-jinkui').includes('red-poria'));
  } finally {
    fs.rmSync(folder, {recursive: true, force: true});
  }
});


test('sleep-heart and post-meal questions reach clinical comparisons in the actual generated index', async () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'symptom-pathways-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:path.join(__dirname,'..')});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [query,url] of [
      ['잠이 안 오고 두근거리며 입이 말라요','/questions/choice/insomnia-palpitations/'],
      ['피곤한데 잠이 안 오고 마음이 가라앉지 않아요','/symptom-clinical/insomnia/'],
      ['과식 뒤 트림과 신물이 올라와요','/symptom-clinical/dyspepsia/'],
    ]) for(const text of [query,query.replace(/\s/g,'')]) {
      await b.enter(text);
      assert.equal(resultUrls(b)[0],url,text);
    }
  } finally {fs.rmSync(folder,{recursive:true,force:true});}
});


test('search exposes its results and announces loading, count and cleared state', async () => {
  let finish;
  const b = browser(() => new Promise(resolve => { finish = resolve; }));
  const pending = b.enter('불면');
  const status = b.nodes.get('ms-ksearch-status');
  assert.equal(b.panel.attributes.role, 'region');
  assert.match(b.attributes['aria-controls'], /ms-ksearch-panel/);
  assert.equal(status.textContent, '검색 자료를 불러오는 중입니다.');
  assert.equal(b.panel.attributes['aria-busy'], 'true');
  await new Promise(resolve => setImmediate(resolve));
  finish({ok: true, json: async () => rows});
  await pending;
  assert.match(status.textContent, /불면 검색 결과 2개/);
  assert.equal(b.panel.attributes['aria-busy'], 'false');
  await b.enter('');
  assert.equal(status.textContent, '');
  assert.equal(b.panel.attributes['aria-busy'], 'false');
});

test('lateral hip and gluteal tendon questions reach the hip assessment with spacing variants',async()=>{
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'lateral-hip-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const query of ['옆엉덩이 통증','옆엉덩이통증','중둔근 건병증','중둔근건병증','대전자 통증 증후군']){
      await b.enter(query);
      assert.equal(resultUrls(b)[0],'/conditions/hip-pain/',query);
    }
    const hip=archive.find(r=>r.url==='/conditions/hip-pain/');
    assert.match(hip.text,/다음 날/);
    assert.match(hip.text,/근력저하/);
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
});


test('new regional questions retrieve existing assessment pages with spacing variants',async()=>{
  const root=path.join(__dirname,'..');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'regional-pain-search-'));
  try {
    const output=path.join(folder,'index.json');
    execFileSync(process.env.PYTHON || 'python',['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()',output],{cwd:root});
    const archive=JSON.parse(fs.readFileSync(output,'utf8'));
    const b=browser(async()=>({ok:true,json:async()=>archive}));
    for(const [query,url] of [
      ['약지 새끼손가락 저림','/nerve-entrapment/ulnar-entrapment/'],
      ['허벅지 앞가쪽 화끈거림','/nerve-entrapment/meralgia-paresthetica/'],
      ['발목 안쪽 발바닥 저림','/nerve-entrapment/tarsal-tunnel/'],
      ['종아리 보행통','/conditions/leg-heaviness/']
    ]) for(const text of [query,query.replace(/\s/g,'')]){
      await b.enter(text);assert.equal(resultUrls(b)[0],url,text);
    }
    const calf=archive.find(r=>r.url==='/conditions/leg-heaviness/');
    assert.match(calf.text,/급성 동맥/);
    assert.match(calf.text,/감각/);
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
});

test('Bareun formula names and talc reverse question reach the detailed sources', async () => {
  const root = path.join(__dirname, '..');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bareun-reverse-search-'));
  try {
    const output = path.join(folder, 'index.json');
    execFileSync(process.env.PYTHON || 'python', ['-c',
      'import sys; from pathlib import Path; sys.path.insert(0,"tools"); import build_korean_search_index as m; m.OUT=Path(sys.argv[1]); m.main()', output], { cwd: root });
    const archive = JSON.parse(fs.readFileSync(output, 'utf8'));
    const b = browser(async () => ({ ok: true, json: async () => archive }));
    for (const [query, target] of [
      ['육일산', '/formulas/liuyi-san/'], ['육일 산', '/formulas/liuyi-san/'],
      ['육일산 구성', '/formulas/liuyi-san/'], ['익원산', '/formulas/liuyi-san/'],
      ['천수산', '/formulas/liuyi-san/'], ['황금 환', '/formulas/huangqin-wan/'],
      ['당귀 수산', '/formulas/danggui-susan/'],
      ['활석이 들어간 처방', '/herbs/talc/'], ['활석이들어간처방', '/herbs/talc/'],
    ]) {
      await b.enter(query);
      assert.equal(resultUrls(b)[0], target, query);
    }
    const row = archive.find(r => r.url === '/herbs/talc/');
    assert.match(row.text, /육일산/);
    assert.match(row.text, /六兩/);
    assert.match(row.text, /6:1/);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});


function searchWorker(fetchImpl, globals = {}) {
  const messages = [];
  const self = {postMessage: message => messages.push(message)};
  vm.runInNewContext(script, {self, fetch: fetchImpl, console: {error() {}}, ...globals});
  return {messages, send: (id, raw) => self.onmessage({data: {id, raw}})};
}

test('worker searches beyond 5000 characters and returns the matching original prose', async () => {
  const text = '앞쪽 설명 '.repeat(1000) + '후반부에는 출전별감별이 정리되어 있습니다.';
  const w = searchWorker(async () => ({ok: true, json: async () => [
    {title: '긴 핵심 문서', url: '/long/', text, snippet: '앞쪽 설명'},
  ]}));
  await w.send(1, '출전별 감별');
  assert.equal(w.messages[0].results[0].doc.url, '/long/');
  assert.match(w.messages[0].results[0].doc.snippet, /출전별감별/);
  assert.equal('text' in w.messages[0].results[0].doc, false, 'Do not copy full articles back to the UI');
});

test('worker compressed index and ordinary JSON fallback return identical results', async () => {
  const body = JSON.stringify(rows);
  for (const broken of [false, true]) {
    const requests = [];
    const w = searchWorker(async url => {
      requests.push(url);
      return url.endsWith('.gz') ? new Response(broken ? 'broken' : require('node:zlib').gzipSync(body)) :
        new Response(body);
    }, {Response, DecompressionStream});
    await w.send(1, '불면');
    assert.equal(w.messages[0].results[0].doc.url, '/conditions/insomnia/');
    assert.equal(requests[0], '/assets/korean-search-index.json.gz');
    assert.equal(requests.length, broken ? 2 : 1);
  }
});

test('worker failure remains retryable and is distinct from no matches', async () => {
  let attempts = 0;
  const w = searchWorker(async () => ++attempts === 1 ? {ok: false, status: 503} :
    {ok: true, json: async () => rows});
  await w.send(1, '불면');
  assert.equal(w.messages[0].error, 'full index unavailable');
  await w.send(2, '불면');
  assert.equal(w.messages[1].results[0].doc.url, '/conditions/insomnia/');
});

test('worker returns only the latest queued query after a shared download', async () => {
  let finish;
  const w = searchWorker(() => new Promise(resolve => {finish = resolve;}));
  const first = w.send(1, '불면');
  const latest = w.send(2, '비염');
  await new Promise(resolve => setImmediate(resolve));
  finish({ok: true, json: async () => rows});
  await Promise.all([first, latest]);
  assert.equal(w.messages.find(m => m.id === 1).results.length, 0);
  assert.equal(w.messages.find(m => m.id === 2).results[0].doc.url, '/conditions/rhinitis/');
});

test('progressive UI shows catalog while worker runs and Escape blocks late results', async () => {
  let worker;
  const b = browser(async () => ({ok: true, json: async () => rows}), {
    Worker: class {
      constructor() {worker = this;}
      postMessage(message) {this.message = message;}
    },
  });
  const query = b.enter('불면');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(b.requests[0][0], '/assets/korean-search-index-catalog.json');
  assert.equal(b.panel.attributes['aria-busy'], 'true');
  assert.match(b.panel.innerHTML, /본문 검색 중/);
  b.escape();
  worker.onmessage({data: {id: worker.message.id, results: [{doc: rows[0]}]}});
  await query;
  assert.equal(b.panel.hidden, true);
});

test('blocked workers use complete JSON and matching snippets preserve escaped markup', async () => {
  const text = '설명 '.repeat(2000) + '<태그>후반검색어와 원문 문맥';
  const b = browser(async () => ({ok: true, json: async () => [
    {title: '긴 문서', url: '/long/', text, snippet: '앞쪽 설명'},
  ]}), {Worker: class {constructor() {throw new Error('blocked');}}});
  await b.enter('후반 검색어');
  assert.equal(b.requests[0][0], '/assets/korean-search-index.json');
  assert.match(b.panel.innerHTML, /후반검색어/);
  assert.match(b.panel.innerHTML, /&lt;태그&gt;/);
  assert.doesNotMatch(b.panel.innerHTML, /<태그>/);
});

test('title keeps its URL and adds at most two distinct matching body sections', async () => {
  const text = '오령산 오령산 오령산 오 령 산 오령산';
  const row = {title: '오령산', url: '/formula/', text, sections: ['원문','연구','감별'],
    passages: [[4,7,0,'aaaaaaaaaaaa'],[8,11,0,'bbbbbbbbbbbb'],
      [12,17,1,'cccccccccccc'],[18,21,2,'dddddddddddd']]};
  const w = searchWorker(async () => ({ok:true, json:async()=>[row]}));
  await w.send(1,'오령산');
  const doc = w.messages[0].results[0].doc;
  assert.equal(doc.url, '/formula/');
  assert.deepEqual(Array.from(doc.more, item => item.url),
    ['/formula/#ms-p-aaaaaaaaaaaa','/formula/#ms-p-cccccccccccc']);
});

function hashedFixture({blockedCache = false, brokenGzip = false, missingPassages = false} = {}) {
  const {createHash, webcrypto} = require('node:crypto');
  const files = new Map(), stored = new Map(), requests = [];
  const asset = (kind, value) => {
    const body = JSON.stringify(value), sha256 = createHash('sha256').update(body).digest('hex');
    const file = `${kind}-${sha256}.json`;
    files.set('/assets/korean-search/' + file, body);
    return {file, sha256};
  };
  const locations = asset('passages', {passages: [[0, 8, 0, '123456abcdef']], sections: ['연구']});
  const full = [{title: '문서', url: '/long/', text: '42584167 후반 문단', snippet: '앞쪽', boost: 8,
    passages: [[0, 8, 0, '123456abcdef']], sections: ['연구']}];
  const {passages, sections, ...prose} = full[0];
  const core = asset('core', [{...prose, locations}]);
  const manifest = {version: 1, core, catalog: asset('catalog', [{...prose, text: undefined}])};
  return {stored, requests, manifest, files,
    globals: {crypto: webcrypto, TextEncoder, Response, DecompressionStream,
      caches: {open: async () => {
        if (blockedCache) throw new Error('cache blocked');
        return {match: async key => stored.get(key)?.clone(), delete: async key => stored.delete(key),
          put: async (key, value) => stored.set(key, value), keys: async () => [...stored.keys()]};
      }}},
    fetch: async url => {
      requests.push(url);
      if (url.endsWith('-version.json')) return new Response(JSON.stringify(manifest));
      if (url.startsWith('/assets/korean-search-index.json')) return url.endsWith('.gz') ?
        new Response(require('node:zlib').gzipSync(JSON.stringify(full))) : new Response(JSON.stringify(full));
      if (missingPassages && url.includes('passages-')) return new Response('', {status: 404});
      const body = files.get(url.replace(/\.gz$/, ''));
      if (body === undefined) return new Response('', {status: 404});
      return new Response(url.endsWith('.gz') ?
        brokenGzip ? 'broken' : require('node:zlib').gzipSync(body) : body);
    }};
}

test('hashed prose and on-demand passages reuse verified browser cache across workers', async () => {
  const f = hashedFixture();
  const first = searchWorker(f.fetch, f.globals);
  await first.send(1, '42584167');
  assert.equal(first.messages[0].results[0].doc.url, '/long/#ms-p-123456abcdef');
  assert.equal(f.requests.filter(url => url.endsWith('.gz')).length, 2);
  const second = searchWorker(f.fetch, f.globals);
  await second.send(2, '42584167');
  assert.deepEqual(JSON.parse(JSON.stringify(first.messages[0].results)), JSON.parse(JSON.stringify(second.messages[0].results)));
  assert.equal(f.requests.filter(url => url.endsWith('.gz')).length, 2, 'No body/locations retransmission on another page');
  assert.equal(f.requests.filter(url => url.endsWith('-version.json')).length, 2, 'Revalidate current generation');
});

test('bad cached bytes are evicted and fetched again; a changed hash uses fresh prose', async () => {
  const f = hashedFixture();
  const first = searchWorker(f.fetch, f.globals);
  await first.send(1, '42584167');
  const key = '/assets/korean-search/' + f.manifest.core.file;
  f.stored.set(key, new Response('corrupt'));
  await searchWorker(f.fetch, f.globals).send(2, '42584167');
  assert.equal(f.requests.filter(url => url.includes('/core-')).length, 2);
  const body = JSON.parse(f.files.get(key)); body[0].title = '바뀐 문서';
  const text = JSON.stringify(body), sha256 = require('node:crypto').createHash('sha256').update(text).digest('hex');
  f.manifest.core = {file: `core-${sha256}.json`, sha256};
  f.files.set('/assets/korean-search/' + f.manifest.core.file, text);
  const changed = searchWorker(f.fetch, f.globals);
  await changed.send(3, '42584167');
  assert.equal(changed.messages[0].results[0].doc.title, '바뀐 문서');
});

test('cache denial, gzip failure and missing location assets preserve passage results', async () => {
  for (const options of [{blockedCache: true}, {brokenGzip: true}, {missingPassages: true}]) {
    const f = hashedFixture(options), w = searchWorker(f.fetch, f.globals);
    await w.send(1, '42584167');
    assert.equal(w.messages[0].results[0].doc.url, '/long/#ms-p-123456abcdef');
  }
});
