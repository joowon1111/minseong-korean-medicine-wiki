const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const core = require('../docs/assets/sasang-explorer/assessment-ui.js');
const {execFileSync} = require('node:child_process');
const data = JSON.parse(execFileSync('python', ['-c', `import sys,json;sys.path.insert(0,'tools');from pathlib import Path;from ontology import build_ontology;from sasang_symptom_contexts import build_sasang_assessment_explorer;p,_=build_ontology(Path('docs'),Path('data/ontology.json'));print(json.dumps(build_sasang_assessment_explorer(p)))`], {encoding:'utf8',maxBuffer:4*1024*1024}));
const dir = path.join(__dirname, '../docs/assets/sasang-explorer');

test('all four constitutions have source-qualified ordinary/current retrieval', () => {
  core.validate(data);
  for (const c of ['소음인', '소양인', '태음인', '태양인']) {
    const rows = data.contexts.filter(r => r.constitution['skos:prefLabel']['@value'] === c);
    assert(rows.length);
    for (const row of rows) {
      assert(row.assessment.ordinary.note && row.assessment.current.features.length);
      assert(row.classifications.course_statement && row.classifications.location_statement);
      assert.equal(row.formula_contexts, undefined);
    }
  }
});

test('learning group IDs retrieve the correct contexts and keep the later grouping separate', () => {
  assert(core.contexts(data, '소양인', 'sasang-group-soyangin-11-3').some(r => r.pattern['@id'].endsWith('mangeum-heat')));
  assert(core.contexts(data, '태양인', 'sasang-group-taeyangin-12-1').some(r => r.pattern['@id'].endsWith('haeyeok')));
  assert.equal(core.contexts(data, '소음인', 'sasang-group-taeyangin-12-1').length, 0);
  assert.equal(core.contexts(data, '소양인', 'sasang-group-soyangin-11-6').length, 0);
});

test('actual explorer index finds ordinary/current terms with spacing variants', () => {
  const ctx = vm.createContext({URL});
  for (const name of ['data.js', 'sources.js', 'assessment-ui.js', 'source-ui.js'])
    vm.runInContext(fs.readFileSync(path.join(dir, name), 'utf8'), ctx);
  ctx.payload = data;
  vm.runInContext('sasangAssessmentData = SasangAssessment.validate(payload)', ctx);
  const rows = vm.runInContext('D.map(row => ({c:row[0], axis:row[1], text:SasangAssessment.norm(sourceSearchText(row))}))', ctx);
  const cases = [
    ['소음인', '구중 불화', '소음병·깊은 리한/장궐'],
    ['소음인', '땀 뒤 기력 저하', '망양초증·승양'],
    ['소양인', '발열 두통 설사', '신열두통망음·배설 변화'],
    ['태음인', '소변량 증가', '간열·폐조'],
    ['태양인', '기립 시간', '외감요척병'],
    ['태양인', '연하곤란', '내촉소장병'],
  ];
  for (const [c, term, axis] of cases) {
    for (const query of [term, term.replace(/\s/g, '')])
      assert(rows.some(r => r.c === c && r.axis === axis && r.text.includes(core.norm(query))), `${c} ${query}`);
  }
});

test('source links reject external, unanchored and credential-bearing URLs', () => {
  for (const url of ['https://example.com/#x', 'https://wiki.minseong.co.kr/path/', 'https://user@wiki.minseong.co.kr/#x'])
    assert.throws(() => core.sourceURL(url));
  const bad = structuredClone(data);
  bad.contexts[0].assessment.inference_policy = 'recommend-formula';
  assert.throws(() => core.validate(bad));
});
