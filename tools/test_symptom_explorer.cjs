const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const api = require('../docs/assets/archive-tools/symptom-core.js');
const data = JSON.parse(execFileSync('python', ['-c', `import sys,json;sys.path.insert(0,'tools');from pathlib import Path;from ontology import build_ontology;from symptom_explorer import build_symptom_explorer;p,_=build_ontology(Path('docs'),Path('data/ontology.json'));print(json.dumps(build_symptom_explorer(p)))`], {encoding:'utf8',maxBuffer:4*1024*1024}));
const resolve = query => api.resolve(data.symptoms,query);
test('all 15 symptom IDs can be found by name and spaced colloquial expressions', () => {
  assert.equal(data.symptoms.length,15);
  for(const s of data.symptoms) {
    assert.ok(resolve(s.label).ids.includes(s.id),s.label);
    for(const term of s.expressions) {
      assert.ok(resolve(term).ids.includes(s.id),term);
      assert.ok(resolve([...term.replace(/\s/g,'')].join(' ')).ids.includes(s.id),term);
    }
  }
});
test('multiple complaints preserve all routes and never rank diagnoses', () => {
  assert.deepEqual(new Set(resolve('잠이 안 오고 두근거려요').ids),new Set(['symptom-insomnia','symptom-palpitation']));
  assert.equal(data.routes['symptom-insomnia'].length,3);
  assert.equal(data.routes['symptom-nausea'].length,3);
  const heart = data.routes['symptom-insomnia'].find(r=>r.pattern['@id'].endsWith('#heart-spleen-deficiency'));
  const herbs = id => heart.formula_contexts.find(f=>f.formula['@id'].endsWith('#'+id)).ingredients.map(r=>r['rdf:object']['@id'].split('#').pop());
  assert.ok(!herbs('guibi-jisheng').includes('angelica'));
  assert.ok(herbs('guibi-donguibogam').includes('angelica'));
});
test('negated complaints, diagnoses, ambiguous digestion and unknown expressions stay separate', () => {
  for(const q of ['불안은 없어요','불면은 아니에요','어지럽지 않아요','오심이 없어요','안 어지러워요']) assert.deepEqual(resolve(q).ids,[],q);
  assert.deepEqual(resolve('불안은 없고 두근거려요').ids,['symptom-palpitation']);
  assert.deepEqual(resolve('불안은 없어요. 어지러워요').ids,['symptom-dizziness']);
  assert.deepEqual(resolve('입맛이 없어요').ids,['symptom-poor-appetite']);
  assert.deepEqual(resolve('잠이 안 와요').ids,['symptom-insomnia']);
  for(const q of ['불안장애','공황장애','만성피로증후군','기능성소화불량','전혀모르는표현','소음인','인삼']) assert.deepEqual(resolve(q).ids,[],q);
  assert.deepEqual(resolve('소화가 안 돼요').ids,[]);
  assert.equal(resolve('소화가 안 돼요').clarify,true);
  assert.deepEqual(resolve('가슴이 답답해요').ids,['symptom-chest-oppression']);
  assert.deepEqual(resolve('명치가 답답해요').ids,['symptom-epigastric-fullness']);
  assert.deepEqual(resolve('불안해요').ids,['symptom-anxiety']);
  assert.deepEqual(resolve('번조').ids,['symptom-agitation']);
});
test('missing source, qualification or concept fails closed', () => {
  assert.equal(api.validate(data),data);
  for(const mutate of [
    d=>{d.policy='diagnose';},
    d=>{delete d.routes['symptom-insomnia'][0].context['dcterms:source'];},
    d=>{delete d.routes['symptom-insomnia'][0].context['km:inferencePolicy'];},
    d=>{d.routes['symptom-insomnia'][0].context['km:comparePattern']=[];},
    d=>{delete d.concepts[d.routes['symptom-insomnia'][0].pattern['@id']];},
    d=>{delete d.routes['symptom-insomnia'][0].formula_contexts[0].ingredients[0]['skos:scopeNote'];},
  ]) {const copy=structuredClone(data); mutate(copy); assert.throws(()=>api.validate(copy));}
});
