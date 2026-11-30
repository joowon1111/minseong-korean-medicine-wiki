const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const api = require('../docs/assets/archive-tools/symptom-core.js');
const data = JSON.parse(execFileSync('python', ['-c', `import sys,json;sys.path.insert(0,'tools');from pathlib import Path;from ontology import build_ontology;from symptom_explorer import build_symptom_explorer;p,_=build_ontology(Path('docs'),Path('data/ontology.json'));print(json.dumps(build_symptom_explorer(p)))`], {encoding:'utf8',maxBuffer:4*1024*1024}));
const resolve = query => api.resolve(data.symptoms,query);
test('all 19 symptom IDs can be found by name and spaced colloquial expressions', () => {
  assert.equal(data.symptoms.length,19);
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
  assert.equal(data.routes['symptom-insomnia'].length,5);
  assert.equal(data.routes['symptom-nausea'].length,4);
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

test('dryness, night heat and post-meal expressions retrieve source-qualified alternatives', () => {
  for (const [query, ids] of [
    ['잠이 안 오고 두근거리며 입이 말라요. 밤에 몸이 뜨거워요', ['symptom-insomnia','symptom-palpitation','symptom-dry-mouth','symptom-night-heat']],
    ['과식 뒤 트림이 나고 신물이 올라와요. 메스꺼워요', ['symptom-belching','symptom-sour-regurgitation','symptom-nausea']],
  ]) for (const text of [query, query.replace(/\s/g,'')]) {
    assert.deepEqual(new Set(resolve(text).ids), new Set(ids), text);
  }
  for (const query of ['입마름은 없어요','야간 열감은 없어요','트림이 없어요','신물은 없어요']) assert.deepEqual(resolve(query).ids,[],query);
  const route = (symptom, pattern) => data.routes[symptom].find(r=>r.pattern['@id'].endsWith('#'+pattern));
  const dry=route('symptom-dry-mouth','heart-kidney-yin-blood-deficiency');
  assert.ok(dry.context['skos:scopeNote']['@value'].includes('주사 제외'));
  assert.deepEqual(dry.formula_contexts.map(f=>f.formula['@id'].split('#').pop()),['tianwang-buxin-yifang']);
  const suan=route('symptom-insomnia','pattern-suanzaoren-tang');
  assert.deepEqual(suan.formula_contexts.map(f=>f.formula['@id'].split('#').pop()),['suanzaoren-jinkui']);
  const food=route('symptom-belching','food-stagnation');
  assert.deepEqual(food.formula_contexts.map(f=>f.formula['@id'].split('#').pop()),['baohe-danxi']);
  assert.ok(food.context['skos:scopeNote']['@value'].includes('연하곤란'));
  for(const r of [dry,suan,food]) {
    assert.ok(r.treatment_contexts.length);
    assert.ok(r.formula_contexts.every(f=>f.ingredients.length));
    assert.equal(r.context['km:inferencePolicy']['@value'],'context-only');
  }
});
