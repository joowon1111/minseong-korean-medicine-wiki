const { test } = require('node:test');
const assert = require('node:assert/strict');
const { search } = require('../docs/assets/archive-tools/search-core.js');

const row = (url, fields) => ({url, kind:'clinical', title:'', heading:'', text:'', ...fields});

test('Korean spacing variants rank the matching passage over scattered words', () => {
  const rows = [
    row('/other/', {title:'요관 결석', text:'스텐트'}),
    row('/stone/', {text:'요관 스텐트 삽입'}),
    row('/stent/#schedule', {title:'요관 스텐트', heading:'제거 일정'}),
  ];
  for (const query of ['요관스텐트', '요관 스텐트', '요 관스텐 트', '요관　스텐트']) {
    assert.deepEqual(search(rows, query).slice(0, 2), [rows[2], rows[1]]);
  }
  assert.equal(search(rows, '요관스텐트 제거')[0], rows[2]);
  assert.equal(search(rows, '요관스텐트를')[0], rows[2]);
});

test('passage tags, headings, body and kind retain their own boundaries', () => {
  const rows = [
    row('/separate/', {title:'급성', heading:'요폐', tags:['급성', '요폐']}),
    row('/classic/', {text:'급성 요폐', kind:'classic'}),
    row('/clinical/', {tags:['급성 요폐'], text:'급성 요폐 증상'}),
    row('/heading/', {heading:'급성요폐'}),
  ];
  assert.deepEqual(search(rows, '급성요폐', 'clinical'), [rows[3], rows[2]]);
  assert.deepEqual(search(rows, '급성 요폐', 'classic'), [rows[1]]);
  assert.deepEqual(search(rows, '급성요폐'), [rows[3], rows[2], rows[1]]);
  assert.deepEqual(search(rows, '없는용어'), []);
  assert.deepEqual(search(rows, '알려줘'), []);
});
