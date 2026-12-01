/* Qualified documentary contexts; constitution is selected by the reader. */
'use strict';
const SasangAssessment = (() => {
  const norm = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const sourceURL = value => {
    const url = new URL(value);
    if (url.origin !== 'https://wiki.minseong.co.kr' || url.username || url.password || !url.hash) throw Error('Invalid Sasang source');
    return url.href;
  };
  function validate(data) {
    if (data?.schema !== 1 || data.policy !== 'context-only' || !Array.isArray(data.contexts) || !data.concepts) throw Error('Invalid Sasang contexts');
    const known = key => { if (!data.concepts[data.namespace + key]) throw Error('Missing Sasang concept'); };
    for (const row of data.contexts) {
      const c = row.assessment;
      if (c?.inference_policy !== 'context-only' || !c.learning_groups?.length || !c.current?.features?.length || !c.ordinary?.domains?.length || !c.differential?.patterns?.length) throw Error('Unqualified Sasang context');
      [c.constitution, ...c.learning_groups, ...c.ordinary.domains, ...c.differential.patterns].forEach(known);
      for (const field of ['ordinary', 'current', 'severity', 'differential', 'reassessment']) {
        if (!c[field]?.note || !c[field]?.quote) throw Error('Missing Sasang passage');
        sourceURL(c[field].source);
      }
      for (const field of ['location_statement', 'course_statement']) {
        const record = row.classifications?.[field];
        if (!record || !record['dcterms:description']?.['@value'] || !record['skos:scopeNote']?.['@value']) throw Error('Missing Sasang classification');
        sourceURL(record['dcterms:source']['@id']);
      }
    }
    return data;
  }
  function contexts(data, constitution, groupID) {
    return data.contexts.filter(row => row.constitution['skos:prefLabel']['@value'] === constitution &&
      row.learning_groups.some(g => g['@id'] === data.namespace + groupID));
  }
  function searchText(rows) {
    return rows.map(row => {
      const c = row.assessment;
      return [row.pattern['skos:prefLabel']['@value'], c.current.features.join(''),
        ...['ordinary', 'current', 'severity', 'differential', 'reassessment'].flatMap(k => [c[k].note, c[k].quote])].join(' ');
    }).join(' ');
  }
  return {norm, validate, contexts, searchText, sourceURL};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SasangAssessment;

let sasangAssessmentData = null;
function assessmentRows(row) {
  if (!sasangAssessmentData) return [];
  const cid = {'소음인':'soeumin', '소양인':'soyangin', '태음인':'taeeumin', '태양인':'taeyangin'}[row[0]];
  const prefix = {'소음인':12, '소양인':11, '태음인':13, '태양인':12}[row[0]];
  const number = AXIS_ORDER[row[0]].indexOf(row[1]) + 1;
  return SasangAssessment.contexts(sasangAssessmentData, row[0],
    `sasang-group-${cid}-${prefix}-${number}`);
}
function renderAssessment(row) {
  const rows = assessmentRows(row);
  if (!rows.length) return '';
  const sourceLink = (source, text) => `<a href="${esc(SasangAssessment.sourceURL(source))}" target="_blank" rel="noopener">${esc(text)} ↗</a>`;
  const passage = (title, p) => `<h4>${esc(title)}</h4><p>${esc(p.note)}</p><details class="passage"><summary>출처와 발췌</summary><blockquote>${esc(p.quote)}</blockquote>${sourceLink(p.source, '해당 본문')}</details>`;
  return `<section class="summary-box sasang-assessment" aria-label="소증·현증 감별 근거"><h3>평소와 발병 뒤를 나누어 보기</h3>${rows.map(row => {
    const c = row.assessment;
    const classification = field => {
      const r = row.classifications[field];
      const label = sasangAssessmentData.concepts[r['rdf:object']['@id']]['skos:prefLabel']['@value'];
      return sourceLink(r['dcterms:source']['@id'], label);
    };
    const comparisons = c.differential.patterns.map(id => {
      const p = sasangAssessmentData.concepts[sasangAssessmentData.namespace + id];
      return sourceLink(p['foaf:page']['@id'], p['skos:prefLabel']['@value']);
    }).join(' · ');
    return `<article><h4>${esc(row.pattern['skos:prefLabel']['@value'])}</h4><p>${classification('location_statement')} · ${classification('course_statement')}</p>${passage('평소 소증', c.ordinary)}${passage('발병 후 현증', c.current)}${passage('단계·중증도', c.severity)}${passage('감별 조건', c.differential)}<p>${comparisons}</p>${passage('경과 재평가', c.reassessment)}</article>`;
  }).join('')}</section>`;
}
async function loadSasangAssessments() {
  try {
    const response = await fetch('../archive-tools/sasang-assessment-contexts.json');
    if (!response.ok) throw Error('Sasang assessment request failed');
    sasangAssessmentData = SasangAssessment.validate(await response.json());
    if (state.step === 1) renderAxes(el('search').value);
    if (state.step === 2) {
      const host = el('assessment-context');
      if (host) host.innerHTML = renderAssessment(selected());
    }
  } catch (_) {
    // Existing original passages, detailed documents and navigation remain usable.
    const host = el('assessment-context');
    if (host) host.textContent = '추가 감별 자료를 불러오지 못했습니다. 아래 원문·감별 자료를 확인해 주세요.';
  }
}
