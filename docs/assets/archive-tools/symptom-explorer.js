(function (global) {
  'use strict';
  if (!global.document) return;
  // Instant navigation may load this script again. Keep one subscriber per tab.
  if (global.minseongSymptomExplorerInstalled) return;
  global.minseongSymptomExplorerInstalled = true;
  const storageKey = 'minseong:symptom-explorer:v1';
  const lifetime = 30 * 60 * 1000;
  let memory = null, active = null;
  function readState() {
    try { memory = JSON.parse(global.sessionStorage.getItem(storageKey)) || memory; } catch (_) {}
    if (!memory || memory.version !== 1 || Date.now() - memory.time > lifetime ||
        !Array.isArray(memory.selected) || !Array.isArray(memory.open)) {
      memory = null;
      try { global.sessionStorage.removeItem(storageKey); } catch (_) {}
    }
    return memory;
  }
  function writeState(state) {
    memory = state;
    try {
      if (state) global.sessionStorage.setItem(storageKey, JSON.stringify(state));
      else global.sessionStorage.removeItem(storageKey);
    } catch (_) { /* Private browsing can disable storage; instant navigation still works. */ }
  }
  global.addEventListener('pagehide', () => active?.capture());
  const api = global.MinseongSymptomSearch;
  const el = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  function link(label, raw) {
    const url = new URL(raw, global.location.origin);
    if (url.protocol !== 'https:' || url.origin !== 'https://wiki.minseong.co.kr' || url.username || url.password || url.pathname.includes('\\')) throw Error('Invalid source URL');
    return el('a', label, {href:url.pathname + url.search + url.hash});
  }
  const val = (node, field) => node[field]['@value'];
  function evidence(record, title = '출처·적용 범위') {
    const details = el('details', undefined, {class:'symptom-evidence'});
    details.append(el('summary', title), link('근거 본문', record['dcterms:source']['@id']),
      el('p', val(record, 'skos:scopeNote')), el('blockquote', val(record, 'dcterms:description')));
    if (record['km:evidenceLayer']) {
      const layer = val(record, 'km:evidenceLayer');
      const labels = {'editorial-classification':'아카이브의 출처 기반 분류', 'classical-text':'고전 원문', 'later-formulary':'후대 방서', 'clinical-guideline':'임상 진료지침', 'modern-study':'현대 연구'};
      details.append(el('p', labels[layer] || layer));
    }
    return details;
  }
  async function mount(root) {
    root.replaceChildren(el('p', '증상 탐색 자료를 불러오고 있습니다…', {role:'status'}));
    try {
      const response = await fetch('/assets/archive-tools/symptom-contexts.json');
      if (!response.ok) throw Error('Unavailable');
      const data = api.validate(await response.json());
      if (!root.isConnected) return;
      const saved = readState();
      const selected = new Set((saved?.selected || []).filter(id => data.symptoms.some(s => s.id === id)));
      let open = new Set(saved?.open || []), focusKey = saved?.focus || null;
      let restoring = false;
      const form = el('form', undefined, {class:'archive-controls'});
      const input = el('input', undefined, {type:'search', maxlength:'500', 'aria-label':'불편한 증상 입력', placeholder:'예: 잠이 안 오고 두근거려요'});
      form.append(input, el('button', '증상 찾기', {type:'submit'}));
      const status = el('p', '불편한 증상을 입력하거나 아래에서 선택하세요.', {role:'status'});
      const fieldset = el('fieldset', undefined, {class:'symptom-choices'});
      fieldset.append(el('legend', '탐색할 증상 선택'));
      const results = el('div', undefined, {class:'symptom-results'}), checks = new Map();
      function capture() {
        if (!root.isConnected || restoring) return;
        open = new Set([...results.querySelectorAll('details[open]')].map(d => d.dataset.restoreKey));
        if (!selected.size) { writeState(null); return; }
        writeState({version:1, time:Date.now(), selected:[...selected], open:[...open],
          x:global.scrollX, y:global.scrollY, focus:focusKey});
      }
      function keyLinks() {
        root.querySelectorAll('a').forEach((a, i) => { a.dataset.restoreLink = String(i); });
      }
      const concept = ref => {
        const node = data.concepts[ref['@id']];
        return link(val(node, 'skos:prefLabel'), node['foaf:page']['@id']);
      };
      function render() {
        results.replaceChildren();
        for (const symptom of data.symptoms.filter(s => selected.has(s.id))) {
          const section = el('section', undefined, {'aria-label':symptom.label + ' 탐색 결과', 'data-symptom-id':symptom.id});
          section.append(el('h3', symptom.label), el('p', symptom.definition), link('증상 평가와 상세 설명', symptom.url));
          for (const row of data.routes[symptom.id]) {
            const article = el('article', undefined, {'data-pattern-id':row.pattern['@id'].split('#').pop()});
            article.append(el('h4', val(row.pattern, 'skos:prefLabel')), concept(row.pattern),
              el('p', val(row.context, 'km:assessmentNote')));
            for (const [prop, label] of [['km:coSymptomToAssess','함께 문진할 증상'], ['km:comparePattern','비교할 변증']]) {
              const p = el('p', label + ': ');
              row.context[prop].forEach(ref => p.append(concept(ref)));
              article.append(p);
            }
            article.append(evidence(row.context, '증상 맥락의 출처·적용 범위'));
            const supporting = el('details'); supporting.append(el('summary', '동반 증후·감별의 근거 발췌'));
            for (const passage of row.context['km:contextEvidence']) supporting.append(link('감별 근거 본문', passage['dcterms:source']['@id']), el('blockquote', val(passage, 'dcterms:description')));
            article.append(supporting, el('h5', '전통 치법'));
            if (!row.treatment_contexts.length) article.append(el('p', '치법은 변증 상세 문서에서 확인하세요.'));
            for (const record of row.treatment_contexts) article.append(concept(record['rdf:object']), evidence(record, '치법의 출처·적용 범위'));
            article.append(el('h5', '관련 처방 수록형'));
            if (!row.formula_contexts.length) article.append(el('p', '처방은 변증 상세 문서에서 확인하세요.'));
            for (const formula of row.formula_contexts) {
              const detail = el('details', undefined, {class:'symptom-formula', 'data-formula-id':formula.formula['@id'].split('#').pop()});
              detail.append(el('summary', val(formula.formula, 'skos:prefLabel')), concept(formula.formula),
                el('p', val(formula.formula, 'skos:definition')), evidence(formula.context, '처방과 변증의 출처·적용 범위'), el('h6', '구성 본초·보조재료'));
              for (const record of formula.ingredients) {
                const item = el('div', undefined, {'data-herb-id':record['rdf:object']['@id'].split('#').pop()}); item.append(concept(record['rdf:object']), evidence(record, '약량·포제·구성 출처')); detail.append(item);
              }
              article.append(detail);
            }
            section.append(article);
          }
          results.append(section);
        }
        for (const section of results.children) {
          for (const article of section.querySelectorAll('article')) {
            article.querySelectorAll('details').forEach((detail, i) => {
              const key = section.dataset.symptomId + '/' + article.dataset.patternId + '/' + i;
              detail.dataset.restoreKey = key; detail.open = open.has(key);
            });
          }
        }
        keyLinks();
      }
      for (const symptom of data.symptoms) {
        const label = el('label'), check = el('input', undefined, {type:'checkbox', value:symptom.id});
        check.addEventListener('change', () => {
          capture(); focusKey = null;
          if (check.checked) selected.add(symptom.id); else selected.delete(symptom.id);
          status.textContent = selected.size ? '선택한 증상의 동반 증후와 감별 자료를 확인하세요.' : '탐색할 증상을 선택하세요.';
          render();
          capture();
        });
        check.checked = selected.has(symptom.id);
        label.append(check, document.createTextNode(symptom.label)); fieldset.append(label); checks.set(symptom.id, check);
      }
      form.addEventListener('submit', event => {
        event.preventDefault();
        open.clear(); focusKey = null;
        const result = api.resolve(data.symptoms, input.value);
        selected.clear(); result.ids.forEach(id => selected.add(id));
        for (const [id, check] of checks) check.checked = selected.has(id);
        status.textContent = (selected.size ? '찾은 증상을 확인하고 필요한 항목을 조정하세요.' : '아래에서 해당 증상을 선택하거나 구체적인 표현으로 입력하세요.')
          + (result.excluded.length ? ' 없다고 표현한 증상은 선택에서 제외했습니다.' : '')
          + (result.clarify ? ' 소화 불편은 명치 답답함·오심·식욕저하 중 해당 양상을 확인하세요.' : '');
        render();
        capture();
      });
      const sasang = el('aside', undefined, {class:'symptom-sasang-navigation'});
      sasang.append(link('사상의학 소증·현증 비교', 'https://wiki.minseong.co.kr/sasang-explorer/'),
        el('p', '학습할 체질을 선택한 뒤 평소 소증과 발병 후 변화, 표리·순역·중증도와 감별 근거를 함께 살펴봅니다.'));
      root.replaceChildren(form, status, fieldset, sasang, results);
      const reset = el('button', '선택 초기화', {type:'button'});
      reset.addEventListener('click', () => {
        selected.clear(); open.clear(); focusKey = null; input.value = '';
        for (const check of checks.values()) check.checked = false;
        status.textContent = '탐색할 증상을 선택하세요.';
        render(); writeState(null);
      });
      form.append(reset);
      render();
      if (selected.size) status.textContent = '이전에 선택한 증상의 탐색 결과를 복원했습니다.';
      root.addEventListener('toggle', capture, true);
      root.addEventListener('click', event => {
        const anchor = event.target.closest('a');
        if (!anchor || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        focusKey = anchor.dataset.restoreLink; capture();
      }, true);
      active = {root, capture};
      if (saved && selected.size) {
        restoring = true;
        // Restore after MkDocs has replaced the page and applied its own anchor scroll.
        const cancel = () => { restoring = false; };
        for (const type of ['pointerdown', 'wheel', 'keydown']) global.addEventListener(type, cancel, {once:true, passive:true});
        global.requestAnimationFrame(() => global.requestAnimationFrame(() => {
          if (root.isConnected && restoring) {
            const anchor = [...root.querySelectorAll('a')].find(a => a.dataset.restoreLink === focusKey);
            anchor?.focus({preventScroll:true});
            global.scrollTo({left:Number(saved.x) || 0, top:Number(saved.y) || 0, behavior:'instant'});
          }
          restoring = false;
          for (const type of ['pointerdown', 'wheel', 'keydown']) global.removeEventListener(type, cancel);
        }));
      }
    } catch (_) {
      const retry = el('button', '다시 불러오기', {type:'button'}); retry.addEventListener('click', () => mount(root));
      root.replaceChildren(el('p', '탐색 자료를 불러오지 못했습니다. 아래 증상 분류와 상세 문서를 이용하거나 다시 시도하세요.', {role:'status'}), retry);
    }
  }
  function init() {
    for (const root of document.querySelectorAll('[data-symptom-explorer]')) {
      if (root.dataset.symptomReady) continue;
      root.dataset.symptomReady = 'true'; root.classList.add('archive-tools'); mount(root);
    }
  }
  if (global.document$?.subscribe) global.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window === 'undefined' ? globalThis : window);
