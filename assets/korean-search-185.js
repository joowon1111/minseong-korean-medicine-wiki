(() => {
  "use strict";

  const INDEX_URL = "/assets/korean-search-index.json";
  const RESULT_LIMIT = 12;
  const workerContext = typeof document === "undefined";
  const WORKER_URL = workerContext ? "" : (document.currentScript?.src || "/assets/korean-search-185.js");
  let worker = null;
  let workerFailed = false;
  let requestId = 0;
  const pending = new Map();
  let catalogLoading = null;
  let indexLoadFailed = false;
  const fetchOptions = () => ({cache: "no-cache", ...(typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function" ? {signal: AbortSignal.timeout(60000)} : {})});

  // No index or worker is created while simply reading an article.
  function fullSearch(raw) {
    if (workerFailed || typeof Worker === "undefined") return null;
    try {
      if (!worker) {
        worker = new Worker(WORKER_URL);
        worker.onmessage = ({data}) => {
          const job = pending.get(data.id);
          if (!job) return;
          pending.delete(data.id);
          if (data.error) job.reject(new Error(data.error));
          else job.resolve(data.results);
        };
        worker.onerror = () => {
          workerFailed = true;
          worker.terminate();
          worker = null;
          for (const job of pending.values()) job.reject(new Error("search worker failed"));
          pending.clear();
        };
      }
      return new Promise((resolve, reject) => {
        const id = ++requestId;
        pending.set(id, {resolve, reject});
        worker.postMessage({id, raw});
      });
    } catch (error) {
      workerFailed = true;
      return null;
    }
  }

  let manifestLoading = null;
  const assetJobs = new Map();
  const ASSET_ROOT = "/assets/korean-search/";
  function validAsset(ref) {
    return ref && /^(core|catalog|passages)-[a-f0-9]{64}\.json$/.test(ref.file) &&
      ref.file.endsWith("-" + ref.sha256 + ".json");
  }

  function loadManifest() {
    if (typeof crypto === "undefined" || !crypto.subtle) return Promise.resolve(null);
    if (!manifestLoading) manifestLoading = fetch("/assets/korean-search-version.json", fetchOptions())
      .then(r => { if (!r.ok) throw new Error("manifest unavailable"); return r.json(); })
      .then(data => {
        if (data.version !== 1 || !validAsset(data.core) || !validAsset(data.catalog))
          throw new Error("invalid search manifest");
        return data;
      }).catch(() => { manifestLoading = null; return null; });
    return manifestLoading;
  }

  async function readJSON(url, compressed = false, immutable = false) {
    const response = await fetch(url, {...fetchOptions(), ...(immutable ? {cache: "force-cache"} : {})});
    if (!response.ok) throw new Error(`search asset ${response.status}`);
    if (compressed) {
      if (!response.body) throw new Error("compressed index unavailable");
      return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).text();
    }
    return response.text();
  }

  function loadAsset(ref) {
    if (!validAsset(ref)) return Promise.reject(new Error("invalid search asset"));
    if (assetJobs.has(ref.file)) return assetJobs.get(ref.file);
    const job = (async () => {
      const url = ASSET_ROOT + ref.file;
      let cache;
      // Cache only public immutable assets. Search phrases never become keys.
      try { cache = await caches.open(ref.file.startsWith("passages-") ?
        "ms-ksearch-passages-v1" : "ms-ksearch-prose-v1"); } catch {}
      const verify = async text => {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        const hash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
        if (hash !== ref.sha256) throw new Error("search asset hash mismatch");
        return JSON.parse(text);
      };
      try {
        const hit = await cache?.match(url);
        if (hit) return await verify(await hit.text());
      } catch { try { await cache?.delete(url); } catch {} }
      let text;
      if (typeof DecompressionStream !== "undefined") {
        try { text = await readJSON(url + ".gz", true, true); await verify(text); }
        catch { text = undefined; }
      }
      if (text === undefined) text = await readJSON(url, false, true);
      const data = await verify(text);
      // A blocked/full cache must never prevent successful network search.
      try {
        await cache?.put(url, new Response(text, {headers: {"Content-Type": "application/json"}}));
        const keys = await cache?.keys();
        const limit = ref.file.startsWith("passages-") ? 128 : 4;
        if (keys) await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map(key => cache.delete(key)));
      } catch {}
      return data;
    })();
    assetJobs.set(ref.file, job);
    job.catch(() => assetJobs.delete(ref.file));
    return job;
  }

  function loadCatalog() {
    if (!catalogLoading) catalogLoading = loadManifest()
      .then(manifest => manifest ? loadAsset(manifest.catalog) :
        fetch("/assets/korean-search-index-catalog.json", fetchOptions())
          .then(r => { if (!r.ok) throw new Error("catalog unavailable"); return r.json(); }))
      .then(data => {
        if (!Array.isArray(data)) throw new Error("invalid catalog");
        return data.filter(validDoc).map(prepareDoc);
      }).catch(() => { catalogLoading = null; return []; });
    return catalogLoading;
  }

  async function fetchFullIndex() {
    const manifest = await loadManifest();
    if (manifest) {
      try { return await loadAsset(manifest.core); }
      catch { /* Retain the complete legacy index during interrupted deployments. */ }
    }
    return fetchLegacyIndex();
  }

  async function fetchLegacyIndex() {
    if (typeof DecompressionStream !== "undefined") {
      try {
        return JSON.parse(await readJSON(INDEX_URL + ".gz", true));
      } catch (error) { /* Retry the ordinary JSON on older/static hosts. */ }
    }
    const response = await fetch(INDEX_URL, fetchOptions());
    if (!response.ok) throw new Error(`index ${response.status}`);
    return response.json();
  }

  let locationFallback = null;
  async function searchResults(data, raw) {
    const ranked = search(data, raw);
    await Promise.all(ranked.map(async ({doc}) => {
      if (!doc.locations || doc.passages) return;
      let locations;
      try { locations = await loadAsset(doc.locations); }
      catch {
        if (!locationFallback) locationFallback = fetchLegacyIndex().catch(error => {
          locationFallback = null; throw error;
        });
        locations = (await locationFallback).find(row => row.url === doc.url && row.text === doc.text);
        if (!locations) throw new Error("search locations unavailable");
      }
      if (!Array.isArray(locations.passages) || !Array.isArray(locations.sections))
        throw new Error("invalid search locations");
      doc.passages = locations.passages;
      doc.sections = locations.sections;
    }));
    return ranked.map(({doc}) => ({doc: matchSnippet(doc, raw)}));
  }
  let docs = null;
  let loading = null;
  let closeSearch = () => {};
  let announce = () => {};

  const normalize = (s) =>
    String(s || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[·ㆍ,./()[\]{}:;'"!?_\-–—]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const compact = (s) => normalize(s).replace(/\s+/g, "");

  // Broad research searches start at the evidence hub. Match the whole query:
  // a named condition/formula or a paper identifier keeps its ordinary ranking.
  const evidenceQueries = new Set([
    "연구", "논문", "근거", "임상근거", "연구근거", "학술논문", "임상연구",
    "임상시험", "연구논문", "연구자료", "논문검색", "연구검색", "연구성과",
    "치료효과", "치료근거", "연구근거안내", "주요논문", "핵심논문",
    "research", "evidence", "papers", "pubmed", "rct", "메타분석", "코호트연구",
    ...["한의학", "한의", "한방", "한약", "본초", "침", "침치료", "전침", "약침", "추나", "캄포", "kampo", "일본한약", "일본한방"]
      .flatMap((topic) => ["연구", "논문", "근거", "임상근거", "임상연구", "치료효과"].map((intent) => topic + intent)),
  ]);

  const patientAliases = new Map([
    ["잠이안와요", ["불면", "불면증", "수면", "잠"]],
    ["자주깨요", ["불면", "수면", "잠"]],
    ["새벽에깨요", ["불면", "수면"]],
    ["코막힘", ["비염", "알레르기비염", "코막힘"]],
    ["코가막혀요", ["비염", "알레르기비염", "코막힘"]],
    ["허리통증", ["요통", "허리통증"]],
    ["허리가아파요", ["요통", "허리통증"]],
    ["체했어요", ["소화불량", "더부룩함"]],
    ["명치답답함", ["소화불량", "명치답답함"]],
  ]);

  // Match concrete patient phrases inside longer questions, not isolated particles
  // such as "안". These expand document search; they do not select a prescription.
  const patientPhrases = [
    [/피곤(?:해요|하고|해서|합니다)|기운이?없(?:어요|고|어서|습니다)/, ["피로", "기력저하"]],
    [/잠(?:이|도)?안(?:와요|오고|와서|옵니다)|자주깨(?:요|고|서)/, ["불면", "수면"]],
    [/소화(?:가|도)?안(?:돼요|되고|돼서|됩니다)|속(?:이|도)?더부룩(?:해요|하고|해서)/, ["소화불량"]],
    [/밥(?:을|도)?못(?:먹(?:어요|고|어서)|드(?:세요|시고|셔서))|입맛이?없(?:어요|고|어서)/, ["식욕저하"]],
  ];

  async function loadIndex() {
    if (docs) return docs;
    if (!loading) {
      loading = fetchFullIndex()
        .then((data) => {
          if (!Array.isArray(data)) throw new Error('invalid index');
          indexLoadFailed = false;
          docs = data.filter(validDoc).map(prepareDoc);
          if (docs.length !== data.length) console.error('[Minseong Search 185] invalid rows skipped');
          return docs;
        })
        .catch((err) => {
          console.error("[Minseong Search 185] index load failed", err);
          // A temporary failure must not disable search until the next page load.
          loading = null;
          indexLoadFailed = true;
          if (workerContext) throw err;
          return [];
        });
    }
    return loading;
  }

  function validDoc(doc) {
    // The index contains only root-relative internal links, never executable URLs.
    return doc && typeof doc === 'object' && typeof doc.title === 'string' &&
      typeof doc.url === 'string' && /^\/(?!\/)/.test(doc.url) &&
      !/[\\\x00-\x20\x7f]/.test(doc.url) &&
      (doc.keywords == null || Array.isArray(doc.keywords)) &&
      (doc.primary_queries == null || (Array.isArray(doc.primary_queries) &&
        doc.primary_queries.every((query) => typeof query === 'string'))) &&
      (doc.text == null || typeof doc.text === 'string') &&
      Number.isFinite(Number(doc.boost || 0));
  }

  function queryTerms(raw) {
    const n = normalize(raw);
    const c = compact(raw);
    const terms = new Set(n.split(" ").filter(Boolean));
    terms.add(n);
    terms.add(c);
    for (const extra of patientAliases.get(c) || []) {
      terms.add(normalize(extra));
      terms.add(compact(extra));
    }
    let symptomPhrase = false;
    for (const [pattern, extras] of patientPhrases) {
      if (!pattern.test(c)) continue;
      symptomPhrase = true;
      for (const extra of extras) terms.add(extra);
    }
    if (symptomPhrase && /부모님|어머니|아버지|어르신/.test(c)) {
      terms.add("어르신");
      terms.add("노인");
    }
    if (symptomPhrase && c.includes("수술후")) terms.add("수술후");
    if (symptomPhrase) {
      // In a recognized sentence, these particles otherwise match unrelated titles
      // (e.g. "안" matches every "안내"). Keep the complete original query.
      for (const particle of ["안", "못", "후", "도"]) terms.delete(particle);
    }
    return [...terms].filter((x) => x.length >= 1);
  }

  function prepareDoc(doc) {
    const title = normalize(doc.title);
    const titleC = title.replace(/\s+/g, "");
    // 한자 병기는 이름의 일부가 아니다. 부제와 비교 제목은 그대로 구분한다.
    const primaryTitle = compact(String(doc.title).normalize("NFKC")
      .replace(/\([^()]*\)/g, "")
      .replace(/\s+임상 카드\s*$/, ""));
    const keys = (doc.keywords || []).map(normalize);
    const keysC = keys.map((key) => key.replace(/\s+/g, ""));
    const text = normalize(doc.text || doc.snippet);
    const textC = text.replace(/\s+/g, "");
    const primaryQueries = new Set((doc.primary_queries || []).map(compact).filter(Boolean));
    return { doc, title, titleC, primaryTitle, primaryQueries, keys, keysC, text, textC };
  }

  function scoreDoc(prepared, query) {
    const { doc, title, titleC, keys, keysC, text, textC } = prepared;
    const { qn, qc, terms } = query;

    let score = Number(doc.boost || 0);

    // 대표 페이지를 최우선으로: 제목 exact > 제목 prefix > 제목 포함 > keyword > 본문
    if (title === qn || titleC === qc) score += 1200;
    if (title.startsWith(qn) || titleC.startsWith(qc)) score += 650;
    if (title.includes(qn) || titleC.includes(qc)) score += 420;
    if (keys.includes(qn) || keysC.includes(qc)) score += 340;

    let termMatched = false;
    for (const [term, tc] of terms) {
      if (!term) continue;
      if (title.includes(term) || titleC.includes(tc)) {
        score += 160;
        termMatched = true;
      }
      if (keys.some((k) => k.includes(term)) || keysC.some((k) => k.includes(tc))) {
        score += 110;
        termMatched = true;
      }
      if (text.includes(term) || textC.includes(tc)) {
        score += 18;
        termMatched = true;
      }
    }

    // 아무 관련도 없는 문서는 제외
    const matched =
      title.includes(qn) || titleC.includes(qc) ||
      keys.includes(qn) || keysC.includes(qc) ||
      termMatched;

    return matched ? score : 0;
  }

  function search(data, raw) {
    const query = { qn: normalize(raw), qc: compact(raw),
      terms: queryTerms(raw).map((term) => [term, term.replace(/\s+/g, '')]) };
    // Citation punctuation splits identifiers into common tokens such as "10".
    const literal = /^(?:doi\s*:?\s*10\.\d{4,9}\/|10\.\d{4,9}\/|pmid\s*:?\s*\d{6,9})/i.test(raw.trim()) ||
      (query.qc.length >= 6 && /\p{Script=Han}/u.test(raw));
    const evidenceFirst = evidenceQueries.has(query.qc);
    return data
      .map((prepared) => ({ doc: prepared.doc, score: scoreDoc(prepared, query),
        preferred: (evidenceFirst && prepared.doc.url === '/portal/evidence/') ||
          prepared.primaryQueries.has(query.qc),
        literal: literal && prepared.textC.includes(query.qc),
        exact: prepared.titleC === query.qc || prepared.primaryTitle === query.qc }))
      .filter((x) => x.preferred || x.score > 0)
      .sort((a, b) => Number(b.preferred) - Number(a.preferred) || Number(b.exact) - Number(a.exact) ||
        Number(b.literal) - Number(a.literal) || b.score - a.score || a.doc.title.localeCompare(b.doc.title, "ko"))
      .slice(0, RESULT_LIMIT);
  }

  function matchSnippet(doc, raw) {
    const source = doc.text || "";
    const terms = queryTerms(raw).map(compact).filter(term => term.length >= 2)
      .sort((a, b) => b.length - a.length);
    const result = {title: doc.title, url: doc.url, snippet: doc.snippet || source.slice(0, 260)};
    const match = locate(source, terms);
    if (!match) return result;
    const {from, to, term} = match;
    const block = doc.passages?.find(([a, b]) => from >= a && to <= b);
    if (block && /^[a-f0-9]{12}$/.test(block[3])) {
      result.url += "#ms-p-" + block[3];
      result.section = doc.sections[block[2]];
      result.term = term;
    }
    // Keep the canonical title link. Offer distinct, verified body sections
    // only for the literal query, never an inferred synonym or partial token.
    if (doc.passages && term === compact(raw)) {
      const seen = new Set([result.section, doc.title]);
      result.more = [];
      for (const [a, b, index, key] of doc.passages) {
        const label = doc.sections[index];
        if (!label || seen.has(label) || !/^[a-f0-9]{12}$/.test(key)) continue;
        if (!compact(source.slice(a, b)).includes(term)) continue;
        seen.add(label);
        result.more.push({label, url: doc.url + "#ms-p-" + key, term});
        if (result.more.length === 2) break;
      }
    }
    const start = Math.max(0, from - 28);
    const end = Math.min(source.length, start + 260);
    result.snippet = (start ? "…" : "") + source.slice(start, end) + (end < source.length ? "…" : "");
    result.begin = from - start + Number(start > 0);
    result.end = result.begin + to - from;
    return result;
  }

  function locate(source, terms) {
    const chars = [], offsets = [];
    for (let pos = 0; pos < source.length;) {
      const character = String.fromCodePoint(source.codePointAt(pos));
      const normalized = compact(character);
      chars.push(normalized);
      for (let i = 0; i < normalized.length; i++) offsets.push(pos);
      pos += character.length;
    }
    const normalized = chars.join("");
    for (const term of terms) {
      const position = normalized.indexOf(term);
      if (position < 0) continue;
      const last = offsets[position + term.length - 1];
      return {from: offsets[position], to: last + (source.codePointAt(last) > 65535 ? 2 : 1), term};
    }
  }

  if (workerContext) {
    let latest = 0;
    self.onmessage = async ({data}) => {
      latest = data.id;
      try {
        const dataRows = await loadIndex();
        if (latest !== data.id) { self.postMessage({id: data.id, results: []}); return; }
        const results = await searchResults(dataRows, data.raw);
        self.postMessage({id: data.id, results: latest === data.id ? results : []});
      } catch (error) { self.postMessage({id: data.id, error: "full index unavailable"}); }
    };
    return;
  }

  function ensurePanel(searchRoot) {
    let panel = document.getElementById("ms-ksearch-panel");
    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = "ms-ksearch-panel";
    panel.className = "ms-ksearch-panel";
    panel.hidden = true;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "한국어 검색 결과");
    searchRoot.appendChild(panel);
    return panel;
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[m]));
  }

  function setPanelHtml(panel, html) {
    const active = document.activeElement;
    const href = panel.contains?.(active) ? active?.getAttribute("href") : null;
    panel.innerHTML = html;
    if (href) {
      const replacement = [...panel.querySelectorAll("a[href]")]
        .find(link => link.getAttribute("href").split("#")[0] === href.split("#")[0]);
      (replacement || document.querySelector(".md-search__input"))?.focus();
    }
  }

  function render(panel, raw, results, partial = false, failed = false) {
    panel.setAttribute("aria-busy", String(partial));
    if (!raw.trim()) {
      panel.hidden = true;
      setPanelHtml(panel, "");
      announce("");
      document.documentElement.classList.remove("ms-ksearch-active");
      return;
    }

    document.documentElement.classList.add("ms-ksearch-active");
    panel.hidden = false;
    if ((failed || (!partial && !results.length)) && typeof CustomEvent !== "undefined")
      window.dispatchEvent(new CustomEvent("ms-search-fallback"));

    const originalLink = `<a href="/classics/donguibogam/original/?q=${encodeURIComponent(raw.slice(0, 200))}#reader">동의보감 원문에서 별도로 찾기</a>`;

    announce(failed ? "검색 자료를 불러오지 못했습니다. 다시 입력하면 재시도합니다." :
      partial ? "제목·요약 검색 결과입니다. 본문 전체를 확인하고 있습니다." :
      `${raw.trim()} 검색 결과 ${results.length}개${results.length === RESULT_LIMIT ? " 우선 표시" : ""}`);
    if (!results.length) {
      setPanelHtml(panel, `
        <div class="ms-ksearch-head">민성 한국어 검색</div>
        <div class="ms-ksearch-empty">
          ${failed ? "검색 자료를 불러오지 못했습니다. 다시 입력하면 재시도합니다." : partial ? "본문 전체를 검색하고 있습니다." : `<strong>${escapeHtml(raw)}</strong>에 대한 자체 검색 결과가 없습니다.`}
          <span>아래 기본 검색 결과도 함께 확인할 수 있습니다.</span>
          <span>${originalLink}</span>
        </div>`);
      return;
    }

    const excerpt = ({snippet = "", begin, end}) => begin == null ? escapeHtml(snippet) :
      escapeHtml(snippet.slice(0, begin)) + "<mark>" + escapeHtml(snippet.slice(begin, end)) +
      "</mark>" + escapeHtml(snippet.slice(end));
    const items = results.map(({ doc }) => `
      <a class="ms-ksearch-item" href="${escapeHtml(doc.url)}" data-term="${escapeHtml(doc.term)}">
        <span class="ms-ksearch-title">${escapeHtml(doc.title)}</span>
        ${doc.section ? "<small>" + escapeHtml(doc.section) + "</small>" : ""}
        <span class="ms-ksearch-snippet">${excerpt(doc)}</span>
      </a>
      ${doc.more?.length ? `<div class="ms-ksearch-sections">
        ${doc.more.map(hit => `<a class="ms-ksearch-section" href="${escapeHtml(hit.url)}"
          data-term="${escapeHtml(hit.term)}" aria-label="${escapeHtml(doc.title)} 본문 · ${escapeHtml(hit.label)}">
          <span aria-hidden="true">↳</span> ${escapeHtml(hit.label)}</a>`).join("")}
      </div>` : ""}`).join("");

    setPanelHtml(panel, `
      <div class="ms-ksearch-head">
        <span>민성 한국어 검색</span>
        <small>${partial ? "제목·요약 결과 · 본문 검색 중" : `${results.length}개 우선 표시`}</small>
      </div>
      <div class="ms-ksearch-list">${items}</div>
      <div class="ms-ksearch-foot">증상 표현·제목·태그·본문에서 검색한 결과입니다.<br>${originalLink}</div>`);
  }

  function install() {
    const input = document.querySelector(".md-search__input");
    const searchRoot = document.querySelector(".md-search");
    if (!input || !searchRoot) return false;

    if (input.dataset.msKsearch185 === "1") return true;
    closeSearch();
    input.dataset.msKsearch185 = "1";

    const panel = ensurePanel(searchRoot);
    let status = document.getElementById("ms-ksearch-status");
    if (!status) {
      status = document.createElement("span");
      status.id = "ms-ksearch-status";
      status.className = "ms-ksearch-sr-only";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.setAttribute("aria-atomic", "true");
      searchRoot.appendChild(status);
    }
    announce = text => { status.textContent = text; };
    const controls = new Set((input.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean));
    controls.add(panel.id);
    input.setAttribute("aria-controls", [...controls].join(" "));
    let seq = 0;

    const run = async () => {
      const current = ++seq;
      const raw = input.value || "";
      if (!raw.trim()) {
        render(panel, "", []);
        return;
      }
      announce("검색 자료를 불러오는 중입니다.");
      panel.setAttribute("aria-busy", "true");
      const full = fullSearch(raw);
      if (full) {
        // Attach handlers immediately so a worker failure cannot be unhandled
        // while the small catalog is still downloading.
        const outcome = full.then(results => ({results}), error => ({error}));
        const catalog = await loadCatalog();
        if (current !== seq) return;
        render(panel, raw, search(catalog, raw), true);
        const result = await outcome;
        if (current !== seq) return;
        if (!result.error) { render(panel, raw, result.results); return; }
      }
      const data = await loadIndex();
      if (current !== seq) return;
      let results;
      try { results = await searchResults(data, raw); }
      catch { indexLoadFailed = true; results = []; }
      if (current !== seq) return;
      render(panel, raw, results, false, indexLoadFailed);
    };

    input.addEventListener("input", run);
    input.addEventListener("focus", run);
    input.addEventListener("keydown", event => {
      if (event.isComposing || panel.hidden || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
      const links = panel.querySelectorAll("a[href]");
      if (!links.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      links[event.key === "ArrowDown" ? 0 : links.length - 1].focus();
    });
    panel.addEventListener("keydown", event => {
      if (event.isComposing || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
      const links = [...panel.querySelectorAll("a[href]")];
      const index = links.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const next = index + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0 || next >= links.length) input.focus();
      else links[next].focus();
    });

    closeSearch = () => {
      ++seq;
      panel.hidden = true;
      panel.setAttribute("aria-busy", "false");
      announce("");
      document.documentElement.classList.remove("ms-ksearch-active");
    };

    if (typeof window !== "undefined") window.__msKsearchReady = true;
    return true;
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.isComposing) return;
    if (dismissPassages && !document.documentElement.classList.contains("ms-ksearch-active")) dismissPassages();
    closeSearch();
  });

  // Keep the search phrase out of URLs and server logs. The fragment also
  // works on its own when shared, or when session storage is disabled.
  const storageKey = "ms-search-passage";
  document.addEventListener("click", event => {
    const link = event.target.closest?.(".ms-ksearch-item[data-term], .ms-ksearch-section[data-term]");
    if (!link?.dataset.term) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify([link.href, link.dataset.term])); } catch {}
    closeSearch();
    const toggle = document.getElementById("__search");
    if (toggle) toggle.checked = false;
    if (link.href === location.href) showPassage();
  });

  let dismissPassages = null;
  let passageHash = "";

  function clearHighlight() {
    document.querySelectorAll("mark[data-ms-hit]").forEach(mark => {
      const parent = mark.parentNode;
      mark.replaceWith(mark.textContent);
      parent.normalize();
    });
  }

  function showPassage() {
    dismissPassages?.(false);
    clearHighlight();
    if (!/^#ms-p-[a-f0-9]{12}$/.test(location.hash)) return;
    const id = location.hash.slice(1);
    const target = document.getElementById(id) ||
      document.querySelector('[data-ms-previous~="' + id + '"]');
    if (!target) return;
    let query;
    try {
      const [url, term] = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (url === location.href && term) {
        query = term;
        sessionStorage.removeItem(storageKey);
      }
    } catch {}
    const hit = query && locate(target.textContent, [query]);
    highlightPassage(target, hit, true);
    if (!hit) return;

    // Only use verified, rendered anchors. Count paragraphs, not occurrences.
    const matches = [...document.querySelectorAll('[id^="ms-p-"]')].filter(el =>
      /^ms-p-[a-f0-9]{12}$/.test(el.id) && !el.closest('[hidden], [aria-hidden="true"]') &&
      compact(el.textContent).includes(query));
    let current = matches.indexOf(target);
    if (current < 0 || matches.length < 2) return;

    const bar = document.createElement("nav");
    bar.className = "ms-passage-nav";
    bar.setAttribute("aria-label", "본문 일치 문단 이동");
    bar.innerHTML = `<span role="status" aria-live="polite" aria-atomic="true"></span>
      <button type="button" aria-label="이전 일치 문단">↑ 이전</button>
      <button type="button" aria-label="다음 일치 문단">다음 ↓</button>
      <button type="button" aria-label="문단 이동 닫기">닫기</button>`;
    const [prev, next, close] = bar.querySelectorAll("button");
    const update = () => {
      bar.firstElementChild.textContent = `일치 문단 ${current + 1} / ${matches.length}`;
    };
    const move = delta => {
      current = (current + delta + matches.length) % matches.length;
      const el = matches[current];
      clearHighlight();
      passageHash = "#" + el.id;
      location.replace(passageHash);
      highlightPassage(el, locate(el.textContent, [query]), false);
      update();
    };
    dismissPassages = (restore = true) => {
      if (restore && bar.contains(document.activeElement)) matches[current].focus({preventScroll: true});
      bar.remove();
      clearHighlight();
      dismissPassages = null;
    };
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
    close.onclick = () => dismissPassages();
    document.body.appendChild(bar);
    update();
  }

  function highlightPassage(target, hit, focus) {
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let offset = 0;
    if (hit) for (const node of nodes) {
      const start = Math.max(0, hit.from - offset);
      const end = Math.min(node.length, hit.to - offset);
      offset += node.length;
      if (end <= start) continue;
      const range = new Range();
      range.setStart(node, start);
      range.setEnd(node, end);
      const mark = document.createElement("mark");
      mark.dataset.msHit = "";
      range.surroundContents(mark);
    }
    for (let el = target.parentElement; el; el = el.parentElement)
      if (el.tagName === "DETAILS") el.open = true;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    if (focus) target.focus({preventScroll: true});
    (target.querySelector("mark[data-ms-hit]") || target).scrollIntoView({block: "center"});
  }

  if (typeof location !== "undefined") {
    window.addEventListener("hashchange", () => {
      if (passageHash !== location.hash) showPassage();
      passageHash = "";
    });
    if (document.readyState === "complete") showPassage();
    else window.addEventListener("load", showPassage, {once: true});
  }

  // Subscribe once, rather than once for every new search input.
  if (typeof document$ !== "undefined" && document$?.subscribe) {
    document$.subscribe(() => setTimeout(install, 0));
  }

  // Material의 검색 결과 DOM을 기다리지 않는다.
  // 검색 입력 자체가 생기면 즉시 독립 패널을 연결한다.
  if (!install()) {
    const observer = new MutationObserver(() => {
      if (install()) observer.disconnect();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
