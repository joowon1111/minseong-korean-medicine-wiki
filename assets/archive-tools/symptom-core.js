(function (global) {
  'use strict';
  const norm = text => String(text || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const diagnoses = ['불안장애', '공황장애', '만성피로증후군', '기능성소화불량'];
  function resolve(symptoms, text) {
    const query = norm(text).slice(0, 1000), occurrences = [];
    for (const symptom of symptoms) {
      for (const phrase of [symptom.label, ...symptom.aliases, ...symptom.expressions]) {
        const term = norm(phrase);
        let start = query.indexOf(term);
        while (term && start >= 0) {
          const end = start + term.length;
          const insideDiagnosis = diagnoses.some(d => {
            let at = query.indexOf(d);
            while (at >= 0) { if (at <= start && end <= at + d.length) return true; at = query.indexOf(d, at + 1); }
            return false;
          });
          if (!insideDiagnosis) occurrences.push({id:symptom.id, start, end, phrase:query.slice(start, end)});
          start = query.indexOf(term, start + 1);
        }
      }
    }
    // Prefer complete expressions over embedded terms (e.g. 입맛이 없어요).
    const matches = occurrences.filter(a => !occurrences.some(b => a.id === b.id && b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start));
    const found = new Set(), excluded = new Set();
    for (const match of matches) {
      const next = Math.min(...matches.filter(m => m.start >= match.end).map(m => m.start), query.length);
      const tail = query.slice(match.end, next).split(/[,.;!?，。]|지만|는데|하고|고|며/)[0];
      const prefix = query.slice(0, match.start).split(/[,.;!?，。]|지만|는데|고|며/).pop();
      const negative = /없|아니|않|괜찮/.test(tail) || /(?:안|전혀안)$/.test(prefix);
      (negative ? excluded : found).add(match.id);
    }
    return {ids:[...found], excluded:[...excluded].filter(id => !found.has(id)),
      clarify:/소화|더부룩/.test(query) && !found.has('symptom-epigastric-fullness')};
  }
  function validate(data) {
    if (data?.schema !== 1 || data.policy !== 'context-only' || !Array.isArray(data.symptoms) || !data.symptoms.length || !data.routes || !data.concepts) throw Error('Invalid symptom data');
    const sourceURL = raw => {
      const url = new URL(raw);
      if (url.protocol !== 'https:' || url.origin !== 'https://wiki.minseong.co.kr' || url.username || url.password || url.pathname.includes('\\')) throw Error('Invalid source URL');
    };
    for (const node of Object.values(data.concepts)) sourceURL(node['foaf:page']?.['@id']);
    const known = ref => {if (!ref || !data.concepts[ref['@id']]) throw Error('Missing concept');};
    const evidence = record => {
      if (!record?.['@id'] || !record['dcterms:source']?.['@id'] || !record['dcterms:description']?.['@value'] || !record['skos:scopeNote']?.['@value']) throw Error('Missing evidence');
      sourceURL(record['dcterms:source']['@id']);
    };
    for (const symptom of data.symptoms) {
      if (!symptom.id || !symptom.label || !Array.isArray(symptom.aliases) || !Array.isArray(symptom.expressions) || !data.routes[symptom.id]?.length) throw Error('Missing symptom');
      sourceURL(symptom.url);
      for (const row of data.routes[symptom.id]) {
        known(row.symptom); known(row.pattern); evidence(row.context);
        if (row.symptom['@id'].split('#').pop() !== symptom.id || row.context['km:inferencePolicy']?.['@value'] !== 'context-only' || !row.context['km:assessmentNote']?.['@value']) throw Error('Invalid context');
        for (const prop of ['km:coSymptomToAssess', 'km:comparePattern']) {
          if (!row.context[prop]?.length) throw Error('Missing assessment');
          row.context[prop].forEach(known);
        }
        if (!row.context['km:contextEvidence']?.length) throw Error('Missing context evidence');
        for (const p of row.context['km:contextEvidence']) {
          if (!p['dcterms:source']?.['@id'] || !p['dcterms:description']?.['@value']) throw Error('Missing context passage');
          sourceURL(p['dcterms:source']['@id']);
        }
        for (const record of row.treatment_contexts) {evidence(record); known(record['rdf:object']);}
        for (const formula of row.formula_contexts) {
          known(formula.formula); evidence(formula.context);
          for (const record of formula.ingredients) {evidence(record); known(record['rdf:object']);}
        }
      }
    }
    return data;
  }
  const api = {norm, resolve, validate};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.MinseongSymptomSearch = api;
})(typeof window === 'undefined' ? globalThis : window);
