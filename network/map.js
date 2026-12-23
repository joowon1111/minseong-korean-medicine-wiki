/* =====================================================================
   민성 한의학 지식지도 · 인터랙티브 지도 (app.js)
   - Zero-dependency HiDPI Canvas 2D force-directed graph
   - Touch pinch-zoom, pan, node drag, hover neighborhood dimming
   - Progressive 1/2/3-hop expansion + full overview mode
   - Formula common-herb comparison (modal Venn/diff + graph bridge mode)
   - Classical vs later-formulary vs modern (CPG·KCI) evidence styling
   - Clean Markdown table / quote / link renderer for source excerpts
   ===================================================================== */

(function () {
  "use strict";

  const DATA = window.MINSEONG_ONTOLOGY;
  if (!DATA) {
    document.getElementById("loading-overlay").innerHTML =
      '<div class="loading-card"><div class="loading-title">데이터 파일을 찾을 수 없습니다</div><div class="loading-sub">새로고침하거나 한의학 지식망에서 확인해 주세요.</div></div>';
    return;
  }

  const WIKI_BASE = DATA.meta.wikiBase || "https://wiki.minseong.co.kr";

  /* ---------------- Mineral-Pigment Class Palette ---------------- */
  const CLASS_META = {
    Formula:                { light: "#a86a2d", dark: "#dfa05f", shape: "circle",  size: 10.5, short: "처방",     group: "formula-herb" },
    Herb:                   { light: "#2d7458", dark: "#63be98", shape: "circle",  size: 8.5,  short: "본초",     group: "formula-herb" },
    Pattern:                { light: "#2c6a7a", dark: "#66b2c4", shape: "circle",  size: 9.0,  short: "변증",     group: "clinical" },
    TreatmentPrinciple:     { light: "#3f5884", dark: "#7d9cd4", shape: "circle",  size: 8.0,  short: "치법",     group: "clinical" },
    Symptom:                { light: "#a64d3e", dark: "#e08475", shape: "circle",  size: 7.5,  short: "증상",     group: "clinical" },
    ClassicalPassage:       { light: "#8c3b40", dark: "#da787e", shape: "diamond", size: 9.5,  short: "고전 조문", group: "classical" },
    Constitution:           { light: "#8f6f26", dark: "#dfb85c", shape: "square",  size: 12.0, short: "사상체질", group: "sasang" },
    SasangLearningGroup:    { light: "#6a773c", dark: "#a5b864", shape: "circle",  size: 7.8,  short: "학습 병증군", group: "sasang" },
    SasangPatternCategory:  { light: "#7c6348", dark: "#ba9b78", shape: "square",  size: 8.0,  short: "병증 분류", group: "sasang" },
    SasangAssessmentDomain: { light: "#4d797a", dark: "#7eb5b6", shape: "circle",  size: 7.5,  short: "소증 평가", group: "sasang" },
    SasangPhysiology:       { light: "#5b6f6a", dark: "#8fa8a2", shape: "circle",  size: 8.0,  short: "전통 생리", group: "sasang" },
    Acupoint:               { light: "#6e5280", dark: "#ae8fc4", shape: "circle",  size: 6.0,  short: "경혈",     group: "acupoint" },
    Meridian:               { light: "#564c7d", dark: "#978cc9", shape: "square",  size: 10.0, short: "경맥",     group: "acupoint" },
  };

  const CLASS_PRESETS = {
    all:            null,
    "formula-herb": new Set(["Formula", "Herb", "ClassicalPassage"]),
    clinical:       new Set(["Pattern", "TreatmentPrinciple", "Symptom", "Formula"]),
    sasang:         new Set(["Constitution", "SasangLearningGroup", "SasangPatternCategory", "SasangAssessmentDomain", "SasangPhysiology", "Formula", "Pattern", "ClassicalPassage"]),
    acupoint:       new Set(["Acupoint", "Meridian"]),
  };

  const EV_META = {
    classical: { label: "고전 출전·조문", light: "#8f3b2e", dark: "#d97665", dash: [] },
    formulary: { label: "후대 방서·수록형", light: "#a4702c", dark: "#d4a657", dash: [] },
    modern:    { label: "현대 근거 (CPG·KCI)", light: "#255f75", dark: "#68a9c4", dash: [5, 4] },
    editorial: { label: "편집 분류·구조", light: "#7f8c83", dark: "#6d7f77", dash: [] },
  };

  /* ---------------- Data Indexing ---------------- */
  const nodeById = new Map();
  const adj = new Map(); // nodeId -> array of { edgeIdx, otherId, dir: 'out'|'in' }
  const pools = DATA.pools;

  const consonants = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  const compact = value => value.normalize("NFC").toLowerCase().replace(/[\s·・.－-]/g,"");
  const initials = value => value.replace(/[가-힣]/g, c => consonants[Math.floor((c.charCodeAt(0)-44032)/588)]);
  function searchMatch(n, term) {
    return n._compact.includes(term) || (/^[ㄱ-ㅎ]+$/.test(term) && n._initials.includes(term));
  }
  for (const n of DATA.nodes) {
    n.deg = 0;
    n._search = (
      n.label + " " +
      (n.alt ? n.alt.join(" ") : "") + " " +
      (n.code || "") + " " +
      (DATA.classes[n.type] || "")
    ).toLowerCase();
    n._compact = compact(n._search);
    n._initials = initials(compact(n.label));
    nodeById.set(n.id, n);
    adj.set(n.id, []);
  }

  function getDesc(e) { return e.d >= 0 ? pools.d[e.d] : ""; }
  function getScope(e) { return e.n >= 0 ? pools.n[e.n] : ""; }
  function getSrcUrl(e) { return e.u >= 0 ? pools.u[e.u] : ""; }
  function getPath(loc) { return loc && loc.p >= 0 ? pools.p[loc.p] : ""; }

  function classifyEvidence(edge) {
    const sNode = nodeById.get(edge.s);
    const oNode = nodeById.get(edge.o);
    if (edge.e === "classical-text" || edge.p === "recordsFormula" ||
        (sNode && sNode.type === "ClassicalPassage") || (oNode && oNode.type === "ClassicalPassage")) {
      return "classical";
    }
    if (edge.e === "later-formulary") return "formulary";
    if (edge.e === "clinical-guideline" || edge.extRef) return "modern";
    const desc = getDesc(edge);
    if (desc && (desc.includes("jicheng.tw") || desc.includes("theqi.com"))) return "classical";
    if (desc && (desc.includes("nikom.or.kr") || desc.includes("journal.kci.go.kr"))) return "modern";
    return "editorial";
  }

  function detectModernTags(edge) {
    const desc = getDesc(edge);
    const tags = [];
    if (edge.e === "clinical-guideline" || desc.includes("nikom.or.kr")) tags.push("CPG");
    if (desc.includes("journal.kci.go.kr")) tags.push("KCI");
    if (edge.e === "classical-text" || edge.p === "recordsFormula") tags.push("원문");
    if (edge.e === "later-formulary") tags.push("방서");
    return tags;
  }

  const evCountsTotal = { all: 0, classical: 0, formulary: 0, modern: 0, editorial: 0 };
  DATA.edges.forEach((e, idx) => {
    e._idx = idx;
    e._ev = classifyEvidence(e);
    e._tags = detectModernTags(e);
    evCountsTotal.all++;
    evCountsTotal[e._ev]++;
    const s = nodeById.get(e.s);
    const o = nodeById.get(e.o);
    if (s && o) {
      s.deg++;
      o.deg++;
      adj.get(e.s).push({ edgeIdx: idx, otherId: e.o, dir: "out" });
      adj.get(e.o).push({ edgeIdx: idx, otherId: e.s, dir: "in" });
    }
  });

  // Update evidence filter counts
  for (const [k, v] of Object.entries(evCountsTotal)) {
    const el = document.querySelector(`[data-ev-count="${k}"]`);
    if (el) el.textContent = v.toLocaleString();
  }

  // Build Formula list & herb sets for comparison
  const formulas = DATA.nodes.filter(n => n.type === "Formula").sort((a, b) => a.label.localeCompare(b.label, "ko"));
  const herbsByFormula = new Map();
  for (const f of formulas) {
    const map = new Map();
    for (const rel of adj.get(f.id)) {
      const e = DATA.edges[rel.edgeIdx];
      if (rel.dir === "out" && e.p === "containsHerb") {
        map.set(rel.otherId, e);
      }
    }
    herbsByFormula.set(f.id, map);
  }

  /* ---------------- Application State ---------------- */
  const state = {
    theme: "light",
    rootId: "sijunzi-guofang",
    selectedNodeId: "sijunzi-guofang",
    selectedEdgeIdx: null,
    hoveredNodeId: null,
    hopDepth: 1,              // 1, 2, 3, or "all"
    maxNodes: 140,
    showLabels: true,
    physicsOn: true,
    evidenceFilter: "all",    // all, classical, formulary, modern, editorial
    visibleClasses: new Set(Object.keys(DATA.classes)),
    expandedIds: new Set(),   // incrementally expanded nodes via inspector
    compareMode: null,        // null or { aId, bId, shared: Set, onlyA: Set, onlyB: Set }
    cmpDraftA: "sijunzi-guofang",
    cmpDraftB: "shenling-baizhu-guofang",
  };

  // Active simulation nodes & edges
  let simNodes = [];       // [{ id, data, x, y, vx, vy, fx, fy, r, role, hop }]
  let simNodeMap = new Map();
  let simEdges = [];       // [{ edge, src, tgt, role }]
  let alpha = 1.0;

  // Camera transform (world -> screen: sx = x * zoom + panX)
  const cam = { x: 0, y: 0, zoom: 1.0, targetX: 0, targetY: 0, targetZoom: 1.0 };

  // DOM References
  const canvas = document.getElementById("graph-canvas");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("canvas-stage");
  const tooltip = document.getElementById("node-tooltip");
  const leftPanel = document.getElementById("left-panel");
  const inspector = document.getElementById("inspector");
  const inspBody = document.getElementById("inspector-body");
  const zoomReadout = document.getElementById("zoom-readout");
  const statsEl = document.getElementById("graph-stats");
  const rootMiniEl = document.getElementById("active-root-mini");

  let viewW = 1200, viewH = 800, dpr = 1;

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    viewW = Math.max(1, rect.width);
    viewH = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = viewW + "px";
    canvas.style.height = viewH + "px";
  }

  function isMobile() { return window.innerWidth <= 860; }

  function classColor(type) {
    const m = CLASS_META[type] || { light: "#66756f", dark: "#9fb0a9" };
    return state.theme === "dark" ? m.dark : m.light;
  }

  function evColor(ev) {
    const m = EV_META[ev] || EV_META.editorial;
    return state.theme === "dark" ? m.dark : m.light;
  }

  function resolveWikiUrl(url) {
    if (!url) return "#";
    if (/^https?:\/\//i.test(url)) return url;
    return WIKI_BASE + (url.startsWith("/") ? url : "/" + url);
  }

  /* ---------------- Safe Markdown-to-HTML Renderer ---------------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function resolveRelativeMdLink(href, baseUrl) {
    try {
      const url = new URL(href, new URL(baseUrl || "/", WIKI_BASE));
      if (!["https:", "http:"].includes(url.protocol)) return WIKI_BASE;
      if (url.origin === WIKI_BASE) {
        url.pathname = url.pathname.replace(/(index)?\.md$/i, "/").replace(/\/+/g, "/");
      }
      return url.href;
    } catch { return WIKI_BASE; }
  }

  function renderInlineMd(text, baseUrl) {
    let out = escapeHtml(text);
    // Links: [label](url)
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, lbl, href) => {
      const full = resolveRelativeMdLink(href.replace(/&amp;/g, "&"), baseUrl);
      const isExt = /^https?:\/\//i.test(full) && !full.startsWith(WIKI_BASE);
      return `<a href="${escapeHtml(full)}" target="_blank" rel="noopener noreferrer">${lbl}${isExt ? " ↗" : ""}</a>`;
    });
    // Bold **text**
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Inline code `code`
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    return out;
  }

  function renderMarkdown(raw, baseUrl) {
    if (!raw) return "";
    const lines = raw.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line) { i++; continue; }

      // Markdown table detection
      if (line.startsWith("|") && line.endsWith("|")) {
        const tblLines = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          tblLines.push(lines[i].trim());
          i++;
        }
        const parseRow = row => row.replace(/^\||\|$/g, "").split("|").map(c => c.trim());
        const isSep = row => /^\|?[\s:\-|]+\|?$/.test(row);
        if (tblLines.length >= 2 && isSep(tblLines[1])) {
          const head = parseRow(tblLines[0]);
          const body = tblLines.slice(2).map(parseRow);
          html.push('<div class="md-table-wrap"><table class="md-table"><thead><tr>');
          head.forEach(h => html.push(`<th>${renderInlineMd(h, baseUrl)}</th>`));
          html.push("</tr></thead><tbody>");
          body.forEach(r => {
            html.push("<tr>");
            r.forEach(c => html.push(`<td>${renderInlineMd(c, baseUrl)}</td>`));
            html.push("</tr>");
          });
          html.push("</tbody></table></div>");
        } else {
          // Single-row table snippet (very common in ontology.jsonld!)
          html.push('<div class="md-table-wrap"><table class="md-table"><tbody>');
          tblLines.forEach(tl => {
            if (isSep(tl)) return;
            html.push("<tr>");
            parseRow(tl).forEach(c => html.push(`<td>${renderInlineMd(c, baseUrl)}</td>`));
            html.push("</tr>");
          });
          html.push("</tbody></table></div>");
        }
        continue;
      }

      // Blockquote
      if (line.startsWith(">")) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        html.push(`<blockquote>${qLines.map(q => renderInlineMd(q, baseUrl)).join("<br>")}</blockquote>`);
        continue;
      }

      // Paragraph
      html.push(`<p>${renderInlineMd(line, baseUrl)}</p>`);
      i++;
    }
    return html.join("");
  }

  /* ---------------- Subgraph Builder ---------------- */
  function buildSubgraph() {
    const prevPos = new Map();
    for (const sn of simNodes) {
      prevPos.set(sn.id, { x: sn.x, y: sn.y, vx: sn.vx, vy: sn.vy });
    }

    const picked = new Map(); // nodeId -> { hop, role }
    let edgeCandidates = [];

    if (state.compareMode) {
      const { aId, bId, shared, onlyA, onlyB } = state.compareMode;
      picked.set(aId, { hop: 0, role: "cmp-a" });
      picked.set(bId, { hop: 0, role: "cmp-b" });
      for (const h of shared) picked.set(h, { hop: 1, role: "cmp-shared" });
      for (const h of onlyA) picked.set(h, { hop: 1, role: "cmp-only-a" });
      for (const h of onlyB) picked.set(h, { hop: 1, role: "cmp-only-b" });

      // Include direct edges between A and B or A/B and their herbs
      for (const e of DATA.edges) {
        if (!picked.has(e.s) || !picked.has(e.o)) continue;
        if (e.p === "containsHerb" && (e.s === aId || e.s === bId)) {
          const herbId = e.o;
          let role = "cmp-shared";
          if (shared.has(herbId)) role = "cmp-shared";
          else if (e.s === aId) role = "cmp-only-a";
          else role = "cmp-only-b";
          edgeCandidates.push({ edge: e, role });
        } else if ((e.s === aId && e.o === bId) || (e.s === bId && e.o === aId)) {
          edgeCandidates.push({ edge: e, role: "cmp-bridge" });
        }
      }
    } else if (state.hopDepth === "all") {
      // Full clustered overview (respect class toggles & evidence filter loosely)
      const cap = state.maxNodes >= 420 ? DATA.nodes.length : Math.min(DATA.nodes.length, Math.max(260, state.maxNodes * 3));
      const sorted = DATA.nodes
        .filter(n => state.visibleClasses.has(n.type))
        .sort((a, b) => (b.id === state.rootId ? 9999 : b.deg) - (a.id === state.rootId ? 9999 : a.deg))
        .slice(0, cap);
      for (const n of sorted) {
        picked.set(n.id, { hop: n.id === state.rootId ? 0 : 1, role: n.id === state.rootId ? "root" : "normal" });
      }
      for (const e of DATA.edges) {
        if (picked.has(e.s) && picked.has(e.o)) {
          edgeCandidates.push({ edge: e, role: "normal" });
        }
      }
    } else {
      // BFS Progressive Hop Expansion from rootId + any manually expandedIds
      const maxHop = Number(state.hopDepth);
      const root = nodeById.get(state.rootId) || DATA.nodes[0];
      state.rootId = root.id;
      const queue = [{ id: root.id, hop: 0 }];
      picked.set(root.id, { hop: 0, role: "root" });

      // Ensure manually expanded nodes are also explored one extra hop
      while (queue.length > 0 && picked.size < state.maxNodes) {
        const { id, hop } = queue.shift();
        const canExpand = hop < maxHop || (state.expandedIds.has(id) && hop < maxHop + 2);
        if (!canExpand) continue;
        // Prioritize edges matching current evidence filter, classical/comparison edges first
        const rels = (adj.get(id) || []).slice().sort((r1, r2) => {
          const e1 = DATA.edges[r1.edgeIdx], e2 = DATA.edges[r2.edgeIdx];
          const w = e => {
            let score = 0;
            if (state.evidenceFilter !== "all" && e._ev === state.evidenceFilter) score += 20;
            if (e._ev === "classical") score += 6;
            if (e._ev === "modern") score += 4;
            if (e.p !== "containsHerb" && e.p !== "belongsToMeridian") score += 3;
            return score;
          };
          return w(e2) - w(e1);
        });

        for (const rel of rels) {
          if (picked.size >= state.maxNodes) break;
          const other = nodeById.get(rel.otherId);
          if (!other) continue;
          if (!state.visibleClasses.has(other.type) && other.id !== state.rootId) continue;
          if (state.evidenceFilter !== "all" && DATA.edges[rel.edgeIdx]._ev !== state.evidenceFilter && other.id !== state.rootId) continue;
          if (!picked.has(other.id)) {
            picked.set(other.id, { hop: hop + 1, role: "normal" });
            queue.push({ id: other.id, hop: hop + 1 });
          }
        }
      }

      for (const e of DATA.edges) {
        if (picked.has(e.s) && picked.has(e.o)) {
          edgeCandidates.push({ edge: e, role: "normal" });
        }
      }
    }

    // Build simNodes with deterministic pleasing initial layout
    simNodes = [];
    simNodeMap = new Map();

    const groupAngles = {};
    const classKeys = Object.keys(DATA.classes);
    classKeys.forEach((ck, i) => { groupAngles[ck] = (i / classKeys.length) * Math.PI * 2; });

    let idx = 0;
    const total = picked.size || 1;
    for (const [id, info] of picked.entries()) {
      const data = nodeById.get(id);
      const cm = CLASS_META[data.type] || { size: 7 };
      const degBoost = Math.min(8, Math.sqrt(data.deg) * 0.9);
      let r = cm.size + degBoost * 0.45;
      if (info.role === "root" || info.role === "cmp-a" || info.role === "cmp-b") r = Math.max(r, 15.5);

      let x, y, vx = 0, vy = 0, fx = null, fy = null;

      if (state.compareMode) {
        const { shared, onlyA, onlyB } = state.compareMode;
        if (info.role === "cmp-a") { x = -230; y = 0; fx = x; fy = y; }
        else if (info.role === "cmp-b") { x = 230; y = 0; fx = x; fy = y; }
        else if (info.role === "cmp-shared") {
          const list = Array.from(shared);
          const pos = list.indexOf(id);
          const span = Math.max(190, list.length * 50);
          x = 0;
          y = list.length === 1 ? 0 : -span / 2 + (pos / (list.length - 1)) * span;
        } else if (info.role === "cmp-only-a") {
          const list = Array.from(onlyA);
          const pos = list.indexOf(id);
          const spread = Math.PI * 1.15;
          const ang = Math.PI - spread / 2 + (list.length === 1 ? spread / 2 : (pos / (list.length - 1)) * spread);
          x = -230 + Math.cos(ang) * (135 + (pos % 2) * 34);
          y = Math.sin(ang) * (135 + (pos % 2) * 34);
        } else if (info.role === "cmp-only-b") {
          const list = Array.from(onlyB);
          const pos = list.indexOf(id);
          const spread = Math.PI * 1.15;
          const ang = -spread / 2 + (list.length === 1 ? spread / 2 : (pos / (list.length - 1)) * spread);
          x = 230 + Math.cos(ang) * (135 + (pos % 2) * 34);
          y = Math.sin(ang) * (135 + (pos % 2) * 34);
        }
      } else if (prevPos.has(id) && state.hopDepth !== "all") {
        const p = prevPos.get(id);
        x = p.x; y = p.y; vx = p.vx * 0.3; vy = p.vy * 0.3;
      } else if (info.hop === 0) {
        x = 0; y = 0;
      } else if (state.hopDepth === "all") {
        const ga = groupAngles[data.type] || 0;
        const jitter = ((idx * 137.508) % 360) * (Math.PI / 180);
        const rad = 110 + Math.sqrt(idx) * 28;
        x = Math.cos(ga) * 190 + Math.cos(jitter) * rad * 0.72;
        y = Math.sin(ga) * 190 + Math.sin(jitter) * rad * 0.72;
      } else {
        const ang = (idx / Math.max(1, total - 1)) * Math.PI * 2 - Math.PI / 2;
        const rad = info.hop === 1 ? 190 : info.hop === 2 ? 330 : 450;
        x = Math.cos(ang) * rad;
        y = Math.sin(ang) * rad;
      }

      const sn = { id, data, x, y, vx, vy, fx, fy, r, hop: info.hop, role: info.role };
      simNodes.push(sn);
      simNodeMap.set(id, sn);
      idx++;
    }

    simEdges = edgeCandidates.map(ec => ({
      edge: ec.edge,
      src: simNodeMap.get(ec.edge.s),
      tgt: simNodeMap.get(ec.edge.o),
      role: ec.role,
    })).filter(se => se.src && se.tgt);

    alpha = 1.0;
    statsEl.textContent = `${simNodes.length.toLocaleString()} / ${DATA.nodes.length.toLocaleString()}`;
    const rootNode = nodeById.get(state.rootId);
    if (rootNode) {
      rootMiniEl.textContent = rootNode.label.split("—")[0].trim();
    }
    fitToView(true);
  }

  /* ---------------- Force Simulation ---------------- */
  function stepPhysics() {
    if (!state.physicsOn || alpha < 0.004) return;
    const n = simNodes.length;
    if (n === 0) return;

    const isOverview = state.hopDepth === "all" && !state.compareMode;
    const repulse = isOverview ? 2100 : state.compareMode ? 3600 : n <= 24 ? 8800 : n <= 80 ? 4400 : 2800;
    const springLen = isOverview ? 82 : state.compareMode ? 148 : n <= 16 ? 190 : n <= 50 ? 132 : 102;
    const springK = state.compareMode ? 0.025 : 0.045;
    const centerPull = isOverview ? 0.011 : state.compareMode ? 0.006 : 0.012;

    // Pairwise repulsion (spatial skip for huge overview graphs)
    if (n <= 450) {
      for (let i = 0; i < n; i++) {
        const a = simNodes[i];
        for (let j = i + 1; j < n; j++) {
          const b = simNodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distSq = dx * dx + dy * dy;
          if (distSq < 1) { dx = (Math.random() - 0.5) * 2; dy = (Math.random() - 0.5) * 2; distSq = 4; }
          if (isOverview && distSq > 90000) continue;
          const dist = Math.sqrt(distSq);
          const minD = a.r + b.r + 18;
          let force = repulse / distSq;
          if (dist < minD) force += (minD - dist) * 0.45;
          const fx = (dx / dist) * force * alpha;
          const fy = (dy / dist) * force * alpha;
          if (a.fx === null) { a.vx -= fx; a.vy -= fy; }
          if (b.fx === null) { b.vx += fx; b.vy += fy; }
        }
      }
    } else {
      // Fast coarse grid-less sampling repulsion for 500+ nodes
      const stride = Math.ceil(n / 220);
      for (let i = 0; i < n; i++) {
        const a = simNodes[i];
        for (let j = (i % stride); j < n; j += stride) {
          if (i === j) continue;
          const b = simNodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let distSq = dx * dx + dy * dy + 16;
          if (distSq > 62500) continue;
          const dist = Math.sqrt(distSq);
          const force = (repulse * 0.9) / distSq;
          const fx = (dx / dist) * force * alpha;
          const fy = (dy / dist) * force * alpha;
          if (a.fx === null) { a.vx -= fx; a.vy -= fy; }
        }
      }
    }

    // Spring attraction along edges
    for (const se of simEdges) {
      const a = se.src, b = se.tgt;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetLen = se.role === "cmp-bridge" ? 460 : springLen + (a.r + b.r) * 1.1;
      const disp = (dist - targetLen) * springK * alpha;
      const fx = (dx / dist) * disp;
      const fy = (dy / dist) * disp;
      if (a.fx === null) { a.vx += fx; a.vy += fy; }
      if (b.fx === null) { b.vx -= fx; b.vy -= fy; }
    }

    // Gentle gravity toward center (or compare center bridge)
    for (const a of simNodes) {
      if (a.fx !== null) { a.x = a.fx; a.y = a.fy; a.vx = 0; a.vy = 0; continue; }
      if (state.compareMode && a.role === "cmp-shared") {
        a.vx += (0 - a.x) * 0.04 * alpha;
        a.vy += (0 - a.y) * 0.008 * alpha;
      } else if (a.role === "root" && !isOverview) {
        a.vx += (0 - a.x) * 0.08 * alpha;
        a.vy += (0 - a.y) * 0.08 * alpha;
      } else {
        a.vx -= a.x * centerPull * alpha;
        a.vy -= a.y * centerPull * alpha;
      }
      a.vx *= 0.80;
      a.vy *= 0.80;
      const maxSpd = 26;
      const spd = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      if (spd > maxSpd) { a.vx = (a.vx / spd) * maxSpd; a.vy = (a.vy / spd) * maxSpd; }
      a.x += a.vx;
      a.y += a.vy;
    }

    alpha *= isOverview ? 0.975 : 0.985;
  }

  /* ---------------- Camera Helpers ---------------- */
  function getVisibleInsets() {
    if (isMobile()) {
      const sheetOpen = !inspector.classList.contains("collapsed");
      return { left: 16, right: 58, top: 112, bottom: sheetOpen ? viewH * 0.48 + 16 : 64 };
    }
    const leftOpen = !leftPanel.classList.contains("collapsed");
    const rightOpen = !inspector.classList.contains("collapsed");
    return {
      left: leftOpen ? 314 : 24,
      right: rightOpen ? 392 : 24,
      top: 84,
      bottom: 68,
    };
  }

  function fitToView(instant) {
    if (simNodes.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of simNodes) {
      if (n.x - n.r < minX) minX = n.x - n.r;
      if (n.x + n.r > maxX) maxX = n.x + n.r;
      if (n.y - n.r < minY) minY = n.y - n.r;
      if (n.y + n.r > maxY) maxY = n.y + n.r;
    }
    const ins = getVisibleInsets();
    const availW = Math.max(120, viewW - ins.left - ins.right);
    const availH = Math.max(120, viewH - ins.top - ins.bottom);
    const bw = Math.max(140, maxX - minX + 120);
    const bh = Math.max(140, maxY - minY + 110);
    const targetZoom = Math.max(0.22, Math.min(1.38, Math.min(availW / bw, availH / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const centerSX = ins.left + availW / 2;
    const centerSY = ins.top + availH / 2;
    cam.targetZoom = targetZoom;
    cam.targetX = centerSX - cx * targetZoom;
    cam.targetY = centerSY - cy * targetZoom;
    if (instant) {
      cam.zoom = cam.targetZoom;
      cam.x = cam.targetX;
      cam.y = cam.targetY;
    }
  }

  function screenToWorld(sx, sy) {
    return { x: (sx - cam.x) / cam.zoom, y: (sy - cam.y) / cam.zoom };
  }

  function findNodeAt(sx, sy) {
    const w = screenToWorld(sx, sy);
    let best = null, bestD = Infinity;
    const pad = isMobile() ? 14 : 8;
    for (const n of simNodes) {
      const dx = w.x - n.x, dy = w.y - n.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const hitR = n.r + pad / Math.max(0.4, cam.zoom);
      if (d <= hitR && d < bestD) { best = n; bestD = d; }
    }
    return best;
  }

  /* ---------------- Canvas Drawing ---------------- */
  function drawShape(shape, x, y, r) {
    ctx.beginPath();
    if (shape === "diamond") {
      ctx.moveTo(x, y - r * 1.18);
      ctx.lineTo(x + r * 1.05, y);
      ctx.lineTo(x, y + r * 1.18);
      ctx.lineTo(x - r * 1.05, y);
      ctx.closePath();
    } else if (shape === "square") {
      const s = r * 1.72;
      const rr = Math.min(5, s * 0.25);
      ctx.roundRect(x - s / 2, y - s / 2, s, s, rr);
    } else {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }

  function render() {
    // Smooth camera interpolation
    cam.x += (cam.targetX - cam.x) * 0.16;
    cam.y += (cam.targetY - cam.y) * 0.16;
    cam.zoom += (cam.targetZoom - cam.zoom) * 0.16;
    zoomReadout.textContent = Math.round(cam.zoom * 100) + "%";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.scale(cam.zoom, cam.zoom);

    const activeFocusId = state.hoveredNodeId || state.selectedNodeId;
    const hasHover = Boolean(state.hoveredNodeId);
    const neighborSet = new Set();
    if (hasHover) {
      neighborSet.add(state.hoveredNodeId);
      for (const se of simEdges) {
        if (se.src.id === state.hoveredNodeId) neighborSet.add(se.tgt.id);
        if (se.tgt.id === state.hoveredNodeId) neighborSet.add(se.src.id);
      }
    }

    const isDark = state.theme === "dark";
    const css = getComputedStyle(document.documentElement);
    const cmpColors = {
      "cmp-shared": css.getPropertyValue("--cmp-shared").trim() || "#236e53",
      "cmp-only-a": css.getPropertyValue("--cmp-a").trim() || "#9e5628",
      "cmp-only-b": css.getPropertyValue("--cmp-b").trim() || "#255f75",
      "cmp-bridge": css.getPropertyValue("--brass").trim() || "#9b7130",
    };

    /* 1. Edges */
    for (const se of simEdges) {
      const e = se.edge;
      const isSelectedEdge = state.selectedEdgeIdx === e._idx;
      const isConnectedHover = hasHover && (se.src.id === state.hoveredNodeId || se.tgt.id === state.hoveredNodeId);
      const isConnectedSel = !hasHover && (se.src.id === state.selectedNodeId || se.tgt.id === state.selectedNodeId);

      // Evidence dimming
      const evMatch = state.evidenceFilter === "all" || e._ev === state.evidenceFilter;
      let stroke = evColor(e._ev);
      let lineW = e._ev === "editorial" ? 1.0 : 1.5;
      let alphaEdge = isDark ? 0.42 : 0.46;
      let dash = (EV_META[e._ev] && EV_META[e._ev].dash) || [];

      if (state.compareMode) {
        stroke = cmpColors[se.role] || stroke;
        lineW = se.role === "cmp-bridge" ? 2.4 : se.role === "cmp-shared" ? 2.0 : 1.3;
        dash = se.role === "cmp-bridge" ? [6, 5] : [];
        alphaEdge = se.role === "cmp-shared" ? 0.85 : se.role === "cmp-bridge" ? 0.72 : 0.48;
      }

      if (!evMatch) alphaEdge *= 0.14;
      if (hasHover) {
        alphaEdge = isConnectedHover ? 0.92 : 0.08;
        if (isConnectedHover) lineW = Math.max(lineW, 2.0);
      } else if (isSelectedEdge) {
        alphaEdge = 0.98;
        lineW = 2.8;
      } else if (isConnectedSel && !state.compareMode) {
        alphaEdge = Math.max(alphaEdge, 0.78);
        lineW = Math.max(lineW, 1.8);
      } else if (simNodes.length > 220) {
        alphaEdge *= 0.35;
      }

      ctx.save();
      ctx.globalAlpha = alphaEdge;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW / Math.max(0.55, Math.min(1.4, cam.zoom));
      ctx.setLineDash(dash);

      // Graceful high bridge arc above shared herbs in compare mode
      const x1 = se.src.x, y1 = se.src.y, x2 = se.tgt.x, y2 = se.tgt.y;
      let arcTopY = (y1 + y2) / 2;
      if (se.role === "cmp-bridge") {
        let topSharedY = 0;
        for (const sn of simNodes) {
          if (sn.role === "cmp-shared" && sn.y < topSharedY) topSharedY = sn.y;
        }
        arcTopY = topSharedY - 82;
      }
      ctx.beginPath();
      if (se.role === "cmp-bridge") {
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2, arcTopY * 1.45, x2, y2);
      } else {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // Subtle directional chevron on focused/hover edges
      if ((isConnectedHover || isSelectedEdge || (isConnectedSel && simNodes.length <= 28)) && cam.zoom >= 0.48 && se.role !== "cmp-bridge") {
        const dx = x2 - x1, dy = y2 - y1;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > se.src.r + se.tgt.r + 24) {
          const ux = dx / dist, uy = dy / dist;
          const ax = x2 - ux * (se.tgt.r + 6);
          const ay = y2 - uy * (se.tgt.r + 6);
          const sz = 5.5;
          ctx.setLineDash([]);
          ctx.fillStyle = stroke;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - ux * sz - uy * sz * 0.52, ay - uy * sz + ux * sz * 0.52);
          ctx.lineTo(ax - ux * sz + uy * sz * 0.52, ay - uy * sz - ux * sz * 0.52);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Edge predicate label: ONLY on explicitly selected edge (keeps graph serene!)
      if (isSelectedEdge && cam.zoom >= 0.52) {
        const mx = (x1 + x2) / 2;
        const my = se.role === "cmp-bridge" ? (0.25 * y1 + 0.5 * (arcTopY * 1.45) + 0.25 * y2) - 10 : (y1 + y2) / 2 - 4;
        const lbl = DATA.predicates[e.p] || e.p;
        ctx.setLineDash([]);
        ctx.font = `600 ${Math.max(10, 11 / Math.sqrt(Math.max(0.75, cam.zoom)))}px "Noto Sans KR", sans-serif`;
        const tw = ctx.measureText(lbl).width + 12;
        ctx.fillStyle = isDark ? "rgba(21,29,27,0.94)" : "rgba(252,249,242,0.96)";
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, my - 9, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = stroke;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, mx, my);
      }

      ctx.restore();
    }

    const labels = [];
    /* 2. Nodes */
    const ringBg = isDark ? "#121817" : "#f3efe6";
    const textMain = isDark ? "#ede7da" : "#1a312d";
    const labelHalo = isDark ? "rgba(18,24,23,0.88)" : "rgba(243,239,230,0.90)";

    for (const sn of simNodes) {
      const m = CLASS_META[sn.data.type] || { shape: "circle", size: 7 };
      let fill = classColor(sn.data.type);
      if (state.compareMode) {
        if (sn.role === "cmp-a" || sn.role === "cmp-only-a") fill = cmpColors["cmp-only-a"];
        else if (sn.role === "cmp-b" || sn.role === "cmp-only-b") fill = cmpColors["cmp-only-b"];
        else if (sn.role === "cmp-shared") fill = cmpColors["cmp-shared"];
      }

      const isRoot = sn.id === state.rootId && !state.compareMode;
      const isSelected = sn.id === state.selectedNodeId;
      const isHover = sn.id === state.hoveredNodeId;
      const dimmed = hasHover && !neighborSet.has(sn.id);

      ctx.save();
      ctx.globalAlpha = dimmed ? 0.16 : 1;

      // Soft outer halo for root / selected / hovered / compare anchors
      if (isRoot || isSelected || isHover || sn.role === "cmp-a" || sn.role === "cmp-b") {
        ctx.save();
        ctx.globalAlpha = dimmed ? 0.06 : isDark ? 0.30 : 0.18;
        ctx.fillStyle = fill;
        drawShape(m.shape, sn.x, sn.y, sn.r + (isHover ? 9 : 7));
        ctx.fill();
        ctx.restore();
      }

      // Main node body
      ctx.fillStyle = fill;
      drawShape(m.shape, sn.x, sn.y, sn.r);
      ctx.fill();

      // Subtle paper border ring
      ctx.lineWidth = (isSelected || isRoot || isHover ? 2.6 : 1.5) / Math.max(0.65, Math.min(1.3, cam.zoom));
      ctx.strokeStyle = isSelected ? (isDark ? "#ede7da" : "#164b43") : ringBg;
      ctx.stroke();

      // Inner seal dot for formulas / roots
      if (sn.data.type === "Formula" || isRoot || sn.role === "cmp-a" || sn.role === "cmp-b") {
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, sn.r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? "rgba(18,24,23,0.45)" : "rgba(255,252,245,0.68)";
        ctx.fill();
      }

      /* 3. Node Labels (Obsidian-style progressive zoom reveal) */
      const isHoveredNeighbor = hasHover && neighborSet.has(sn.id);
      const isHubNode = sn.data.deg >= 22 || sn.data.type === "Constitution" || sn.data.type === "Meridian";
      const shouldShowLabel =
        isSelected || isRoot || isHover || isHoveredNeighbor ||
        sn.role === "cmp-a" || sn.role === "cmp-b" || sn.role === "cmp-shared" ||
        (state.showLabels && (
          simNodes.length <= 42 ||
          (simNodes.length <= 160 && (isHubNode || cam.zoom >= 1.05)) ||
          (cam.zoom >= 1.35) ||
          (state.compareMode && cam.zoom >= 0.42)
        ));

      if (shouldShowLabel && !dimmed) {
        let shortLbl = sn.data.label;
        if (shortLbl.includes("—") && !isHover && !isRoot) {
          const [base, ed] = shortLbl.split("—").map(s => s.trim());
          shortLbl = `${base} (${ed.replace(/ 수록형$/, "").slice(0, 6)})`;
        } else if (shortLbl.length > 20) {
          shortLbl = shortLbl.slice(0, 18) + "…";
        }

        const isBold = isRoot || isSelected || isHover || sn.role === "cmp-a" || sn.role === "cmp-b";
        const fSize = isBold ? 12.5 : (sn.data.type === "Formula" || sn.data.type === "Constitution" || sn.data.type === "Meridian" ? 11.2 : 10.6);
        const effSize = Math.max(10.5 / cam.zoom, Math.min(14, fSize / Math.max(0.75, Math.min(1.18, cam.zoom))));
        ctx.font = `${isBold ? 700 : 500} ${effSize}px ${sn.data.type === "Formula" || isRoot ? '"Noto Serif KR", serif' : '"Noto Sans KR", sans-serif'}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        const ty = sn.y + sn.r + 5;

        labels.push({ sn, text: shortLbl, font: ctx.font, ty, size: effSize,
          priority: isHover ? 5 : isSelected ? 4 : isRoot ? 3 : isBold ? 2 : isHoveredNeighbor ? 1 : 0 });
      }
      ctx.restore();
    }

    // Reserve selected labels first. Try below and above before hiding a lower priority label.
    const occupied = [];
    const insets = getVisibleInsets();
    for (const item of labels.sort((a,b) => b.priority-a.priority || b.sn.data.deg-a.sn.data.deg)) {
      const { sn, text, font, ty, size, priority } = item;
      if (!priority && simNodes.length > 42 && occupied.length >= Math.max(12, 22 * cam.zoom * cam.zoom)) continue;
      ctx.font = font;
      const half = ctx.measureText(text).width / 2 + 4;
      const x = sn.x;
      for (const y of [ty, sn.y - sn.r - size - 7, ty + size + 5]) {
        const l = x-half, r = x+half, t = y-2, b = y+size+4;
        if (!priority && (l*cam.zoom+cam.x < insets.left || r*cam.zoom+cam.x > viewW-insets.right ||
            t*cam.zoom+cam.y < insets.top || b*cam.zoom+cam.y > viewH-insets.bottom)) continue;
        if (occupied.some(o => l<o.r && r>o.l && t<o.b && b>o.t)) continue;
        occupied.push({l,r,t,b});
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = labelHalo;
        ctx.lineJoin = "round";
        ctx.strokeText(text, x, y);
        ctx.fillStyle = textMain;
        ctx.fillText(text, x, y);
        break;
      }
    }
    ctx.restore();
  }

  let lastDraw = 0;
  function loop(now) {
    if ((!state.physicsOn || alpha < 0.004) && now-lastDraw < 60) {
      requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    stepPhysics();
    render();
    requestAnimationFrame(loop);
  }

  /* ---------------- Pointer & Multi-Touch Gestures ---------------- */
  const pointers = new Map();
  let dragMode = null; // "pan" | "node" | "pinch"
  let dragNode = null;
  let pointerDownPos = { x: 0, y: 0 };
  let lastPointer = { x: 0, y: 0 };
  let lastPinchDist = 0;
  let lastPinchMid = { x: 0, y: 0 };
  let movedDist = 0;
  let lastTapTime = 0;
  let lastTapNodeId = null;

  function updateTooltip(sn, sx, sy) {
    if (!sn || dragMode) {
      tooltip.hidden = true;
      return;
    }
    const c = classColor(sn.data.type);
    tooltip.innerHTML = `
      <div class="tt-type"><span class="tt-dot" style="background:${c}"></span>${escapeHtml(DATA.classes[sn.data.type] || sn.data.type)}</div>
      <div class="tt-title">${escapeHtml(sn.data.label)}</div>
      ${sn.data.alt && sn.data.alt.length ? `<div class="tt-alt">${escapeHtml(sn.data.alt.slice(0, 3).join(" · "))}</div>` : ""}
      <div class="tt-foot">연결 ${sn.data.deg}건 · 더블클릭 중심 전환</div>
    `;
    tooltip.style.left = Math.max(120, Math.min(viewW - 120, sx)) + "px";
    tooltip.style.top = Math.max(110, sy) + "px";
    tooltip.hidden = false;
  }

  canvas.addEventListener("pointerdown", e => {
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    pointers.set(e.pointerId, { x: sx, y: sy });
    movedDist = 0;
    pointerDownPos = { x: sx, y: sy };
    lastPointer = { x: sx, y: sy };

    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      lastPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      dragMode = "pinch";
      dragNode = null;
      tooltip.hidden = true;
      return;
    }

    const hit = findNodeAt(sx, sy);
    if (hit) {
      dragMode = "node";
      dragNode = hit;
      const w = screenToWorld(sx, sy);
      hit.fx = w.x;
      hit.fy = w.y;
      alpha = Math.max(alpha, 0.35);
      canvas.classList.add("dragging");
      tooltip.hidden = true;
    } else {
      dragMode = "pan";
      dragNode = null;
      canvas.classList.add("dragging");
    }
  });

  canvas.addEventListener("pointermove", e => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;

    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: sx, y: sy });
    }

    if (dragMode === "pinch" && pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (lastPinchDist > 8) {
        const scale = dist / lastPinchDist;
        const newZoom = Math.max(0.18, Math.min(3.5, cam.targetZoom * scale));
        const wx = (mid.x - cam.targetX) / cam.targetZoom;
        const wy = (mid.y - cam.targetY) / cam.targetZoom;
        cam.targetZoom = newZoom;
        cam.targetX = mid.x - wx * newZoom + (mid.x - lastPinchMid.x);
        cam.targetY = mid.y - wy * newZoom + (mid.y - lastPinchMid.y);
      }
      lastPinchDist = dist;
      lastPinchMid = mid;
      return;
    }

    if (dragMode === "node" && dragNode) {
      movedDist += Math.hypot(sx - lastPointer.x, sy - lastPointer.y);
      const w = screenToWorld(sx, sy);
      dragNode.fx = w.x;
      dragNode.fy = w.y;
      dragNode.x = w.x;
      dragNode.y = w.y;
      alpha = Math.max(alpha, 0.3);
      lastPointer = { x: sx, y: sy };
      return;
    }

    if (dragMode === "pan") {
      const dx = sx - lastPointer.x, dy = sy - lastPointer.y;
      movedDist += Math.hypot(dx, dy);
      cam.targetX += dx;
      cam.targetY += dy;
      cam.x += dx;
      cam.y += dy;
      lastPointer = { x: sx, y: sy };
      return;
    }

    // Hover state (desktop)
    if (e.pointerType === "mouse") {
      const hit = findNodeAt(sx, sy);
      state.hoveredNodeId = hit ? hit.id : null;
      canvas.classList.toggle("hovering", Boolean(hit));
      updateTooltip(hit, sx, sy);
    }
  });

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    const wasNode = dragMode === "node" ? dragNode : null;

    if (wasNode) {
      // Unpin after drag so spring layout stays alive (except compare anchors)
      if (!state.compareMode || (wasNode.role !== "cmp-a" && wasNode.role !== "cmp-b")) {
        wasNode.fx = null;
        wasNode.fy = null;
      }
    }

    if (movedDist < 7 && dragMode !== "pinch") {
      if (wasNode) {
        const now = Date.now();
        if (lastTapNodeId === wasNode.id && now - lastTapTime < 340) {
          focusNodeAsRoot(wasNode.id);
          lastTapNodeId = null;
        } else {
          selectNode(wasNode.id, null);
          lastTapNodeId = wasNode.id;
          lastTapTime = now;
        }
      } else if (dragMode === "pan") {
        // Clicking empty canvas on mobile can dismiss expanded sheet softly
      }
    }

    if (pointers.size < 2) dragMode = null;
    dragNode = null;
    canvas.classList.remove("dragging");
  }

  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", () => {
    state.hoveredNodeId = null;
    tooltip.hidden = true;
    canvas.classList.remove("hovering");
  });

  // Wheel Zoom centered at cursor
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.13 : 0.885;
    const newZoom = Math.max(0.18, Math.min(3.6, cam.targetZoom * factor));
    const wx = (sx - cam.targetX) / cam.targetZoom;
    const wy = (sy - cam.targetY) / cam.targetZoom;
    cam.targetZoom = newZoom;
    cam.targetX = sx - wx * newZoom;
    cam.targetY = sy - wy * newZoom;
  }, { passive: false });

  /* ---------------- Inspector Rendering ---------------- */
  function selectNode(nodeId, edgeIdx) {
    const n = nodeById.get(nodeId);
    if (!n) return;
    remember(nodeId);
    state.selectedNodeId = nodeId;
    state.selectedEdgeIdx = edgeIdx !== undefined ? edgeIdx : null;
    inspector.classList.remove("collapsed");
    if (isMobile()) leftPanel.classList.add("collapsed");
    renderInspector();
    // Highlight active seed chip
    document.querySelectorAll(".seed-chip").forEach(ch => {
      ch.classList.toggle("active", ch.dataset.node === state.rootId);
    });
  }

  function focusNodeAsRoot(nodeId, updateUrl = true) {
    if (!nodeById.has(nodeId)) return;
    state.compareMode = null;
    document.getElementById("compare-mode-banner").hidden = true;
    if (updateUrl && state.rootId !== nodeId) snapshot();
    remember(nodeId);
    searchInput.value = "";
    searchClear.hidden = true;
    if (isMobile()) {
      leftPanel.classList.add("collapsed");
      mapEl("btn-sidebar-toggle").setAttribute("aria-expanded","false");
    }
    state.rootId = nodeId;
    state.selectedNodeId = nodeId;
    state.selectedEdgeIdx = null;
    state.expandedIds.clear();
    if (updateUrl && history.replaceState) {
      if (location.hash.slice(1) !== nodeId) history.pushState(null, "", "#" + encodeURIComponent(nodeId));
    }
    inspector.classList.remove("collapsed");
    buildSubgraph();
    renderInspector();
    document.querySelectorAll(".seed-chip").forEach(ch => {
      ch.classList.toggle("active", ch.dataset.node === state.rootId);
    });
  }

  function renderInspector() {
    const node = nodeById.get(state.selectedNodeId);
    if (!node) return;
    const clsLabel = DATA.classes[node.type] || node.type;
    const dot = document.querySelector("#insp-type-pill .type-dot");
    dot.style.background = classColor(node.type);
    document.getElementById("insp-type-label").textContent = clsLabel;

    const selEdge = state.selectedEdgeIdx !== null ? DATA.edges[state.selectedEdgeIdx] : null;
    const evBadge = document.getElementById("insp-ev-badge");
    if (selEdge) {
      evBadge.hidden = false;
      evBadge.className = "ev-badge " + selEdge._ev;
      evBadge.textContent = EV_META[selEdge._ev].label;
    } else if (node.srcLayer) {
      evBadge.hidden = false;
      const mapped = node.srcLayer === "classical-text" ? "classical" : node.srcLayer === "later-formulary" ? "formulary" : node.srcLayer === "clinical-guideline" ? "modern" : "editorial";
      evBadge.className = "ev-badge " + mapped;
      evBadge.textContent = node.srcLayer;
    } else {
      evBadge.hidden = true;
    }

    const parts = [];

    // Title & Alt Names
    parts.push(`<h2 class="insp-title">${escapeHtml(node.label)}</h2>`);
    const metaBits = [];
    if (node.alt && node.alt.length) metaBits.push(node.alt.join(" · "));
    if (node.code) metaBits.push(`코드 ${node.code}`);
    if (node.formStatus === "name-only") metaBits.push("명칭만 언급됨");
    if (node.formStatus === "documented-composition") metaBits.push("구성 약미 확인됨");
    if (metaBits.length) parts.push(`<div class="insp-alts">${escapeHtml(metaBits.join(" | "))}</div>`);
    if (node.def) parts.push(`<p class="insp-def">${escapeHtml(node.def)}</p>`);

    parts.push(readingActions(node));
    parts.push(`<div class="map-actions">
      <button id="star-concept" type="button" aria-pressed="${favorites.has(node.id)}">${favorites.has(node.id) ? "★ 즐겨찾기 해제" : "☆ 즐겨찾기"}</button>
      <button id="copy-concept" type="button">링크 복사</button>
      <a href="map-index.html#${escapeHtml(node.id)}">색인에서 읽기</a></div>`);

    // Primary Actions
    parts.push(`<div class="insp-actions">`);
    if (node.id !== state.rootId || state.compareMode) {
      parts.push(`<button class="btn-primary" id="insp-btn-center" type="button">중심으로 탐색</button>`);
    }
    const isExp = state.expandedIds.has(node.id);
    if (!state.compareMode && state.hopDepth !== "all" && node.id !== state.rootId) {
      parts.push(`<button class="btn-secondary" id="insp-btn-expand" type="button">${isExp ? "확장 접기" : "+ 이웃 펼치기"}</button>`);
    }
    if (node.type === "Formula") {
      parts.push(`<button class="btn-secondary" id="insp-btn-compare" type="button">다른 처방과 비교</button>`);
    }
    if (node.page) {
      parts.push(`<a class="btn-secondary" href="${escapeHtml(resolveWikiUrl(node.page))}" target="_blank" rel="noopener noreferrer">위키 본문 ↗</a>`);
    }
    parts.push(`</div>`);

    // Selected Edge Provenance Card
    if (selEdge) {
      const sNode = nodeById.get(selEdge.s);
      const oNode = nodeById.get(selEdge.o);
      const pLabel = DATA.predicates[selEdge.p] || selEdge.p;
      const scopeTxt = getScope(selEdge);
      const descTxt = getDesc(selEdge);
      const srcUrl = getSrcUrl(selEdge);
      const loc = selEdge.loc;
      const evKey = selEdge._ev;

      parts.push(`<div class="edge-card">`);
      parts.push(`<div class="edge-triple">
        <strong>${escapeHtml(sNode ? sNode.label : selEdge.s)}</strong>
        <span class="pred-chip">${escapeHtml(pLabel)}</span>
        <strong>${escapeHtml(oNode ? oNode.label : selEdge.o)}</strong>
        ${selEdge._tags.map(t => `<span class="ev-badge ${evKey}" style="margin-left:4px">${escapeHtml(t)}</span>`).join("")}
      </div>`);

      if (scopeTxt) {
        parts.push(`<p class="edge-scope">${escapeHtml(scopeTxt)}</p>`);
      }
      if (descTxt) {
        parts.push(`<div class="edge-excerpt ${evKey}">${renderMarkdown(descTxt, loc ? "/" + getPath(loc).replace(/^docs\//, "") : srcUrl)}</div>`);
      }
      parts.push(`<div class="edge-source-footer">`);
      if (srcUrl) {
        parts.push(`<a href="${escapeHtml(resolveWikiUrl(srcUrl))}" target="_blank" rel="noopener noreferrer">근거가 실린 본문 보기 ↗</a>`);
      }
      if (loc) {
        const sp = getPath(loc);
        const pills = [];
        if (sp) pills.push(`<span class="loc-pill">${escapeHtml(sp.split("/").slice(-2).join("/"))}</span>`);
        if (loc.l) pills.push(`<span class="loc-pill">L${escapeHtml(loc.l)}</span>`);
        if (loc.h) pills.push(`<span class="loc-pill">sha:${escapeHtml(loc.h.slice(0, 10))}</span>`);
        if (pills.length) parts.push(`<div class="locator-row">${pills.join("")}</div>`);
      }
      parts.push(`</div></div>`);
    }

    // Grouped Relations List
    const rels = adj.get(node.id) || [];
    const groups = new Map();
    for (const r of rels) {
      const e = DATA.edges[r.edgeIdx];
      const key = `${r.dir}:${e.p}`;
      if (!groups.has(key)) {
        groups.set(key, { dir: r.dir, pred: e.p, label: DATA.predicates[e.p] || e.p, items: [] });
      }
      groups.get(key).items.push({ rel: r, edge: e, other: nodeById.get(r.otherId) });
    }

    if (rels.length === 0) {
      parts.push(`<p class="insp-def" style="color:var(--text-muted)">연결된 관계가 없습니다.</p>`);
    } else {
      // Sort non-containsHerb structural/clinical relations first when browsing a Formula
      const sortedGroups = Array.from(groups.values()).sort((a, b) => {
        const rank = g => g.pred === "recordsFormula" ? 0 : g.pred === "comparesFormulaStructure" || g.pred === "differentiatesFormula" || g.pred.startsWith("explicit") ? 1 : g.pred === "containsHerb" ? 3 : 2;
        return rank(a) - rank(b);
      });

      for (const g of sortedGroups) {
        const arrow = g.dir === "out" ? "→" : "←";
        parts.push(`<div class="rel-group">`);
        parts.push(`<div class="rel-group-head"><span>${arrow} ${escapeHtml(g.label)}</span><span class="mono-meta">${g.items.length}</span></div>`);
        parts.push(`<div class="rel-list">`);
        const showLimit = g.items.length > 30 ? 30 : g.items.length;
        for (let k = 0; k < showLimit; k++) {
          const it = g.items[k];
          if (!it.other) continue;
          const isSel = state.selectedEdgeIdx === it.edge._idx;
          const cc = classColor(it.other.type);
          const ec = evColor(it.edge._ev);
          parts.push(`<button class="rel-item${isSel ? " selected" : ""}" style="border-left-color:${cc}" data-edge-idx="${it.edge._idx}" data-other-id="${escapeHtml(it.other.id)}" type="button">
            <div class="rel-item-main">
              <div class="rel-item-title">${escapeHtml(it.other.label)}</div>
              <div class="rel-item-sub">
                <span class="rel-ev-dot" style="background:${ec}"></span>
                <span>${escapeHtml(DATA.classes[it.other.type] || it.other.type)}</span>
                <span>· ${escapeHtml(EV_META[it.edge._ev].label)}</span>
                ${it.edge._tags.length ? `<span>(${escapeHtml(it.edge._tags.join("·"))})</span>` : ""}
              </div>
            </div>
            <span class="mono-meta">›</span>
          </button>`);
        }
        if (g.items.length > showLimit) {
          parts.push(`<div class="mono-meta" style="padding:4px 6px">외 ${g.items.length - showLimit}건 (검색·필터로 좁혀보세요)</div>`);
        }
        parts.push(`</div></div>`);
      }
    }

    inspBody.innerHTML = parts.join("");

    // Bind dynamic buttons
    const btnCenter = document.getElementById("insp-btn-center");
    if (btnCenter) btnCenter.addEventListener("click", () => focusNodeAsRoot(node.id));

    const btnExp = document.getElementById("insp-btn-expand");
    if (btnExp) btnExp.addEventListener("click", () => {
      if (state.expandedIds.has(node.id)) state.expandedIds.delete(node.id);
      else state.expandedIds.add(node.id);
      buildSubgraph();
      renderInspector();
    });

    const btnCmp = document.getElementById("insp-btn-compare");
    if (btnCmp) btnCmp.addEventListener("click", () => {
      state.cmpDraftA = node.id;
      // Try finding a natural comparison partner from ontology edges
      const partner = (adj.get(node.id) || []).find(r => {
        const p = DATA.edges[r.edgeIdx].p;
        return ["comparesFormulaStructure", "differentiatesFormula", "explicitAddition", "explicitDoseIncrease", "explicitRemoval", "sharesFormulaStructureWith"].includes(p);
      });
      if (partner) state.cmpDraftB = partner.otherId;
      openCompareModal();
    });

    inspBody.querySelectorAll(".rel-item").forEach(btn => {
      btn.addEventListener("click", () => {
        const eIdx = Number(btn.dataset.edgeIdx);
        const otherId = btn.dataset.otherId;
        state.selectedEdgeIdx = eIdx;
        // If clicked relation's other node is in current graph, keep focus nicely; otherwise inspect edge right here
        if (simNodeMap.has(otherId)) {
          const on = simNodeMap.get(otherId);
          state.selectedNodeId = state.selectedNodeId; // stay on current node to read provenance card first
          renderInspector();
          inspBody.scrollTo({ top: 0, behavior: "smooth" });
          // Pulse camera gently toward pair midpoint
          const cur = simNodeMap.get(state.selectedNodeId);
          if (cur && on) {
            const mx = (cur.x + on.x) / 2, my = (cur.y + on.y) / 2;
            cam.targetX = viewW / 2 - mx * cam.targetZoom;
            cam.targetY = viewH / 2 - my * cam.targetZoom;
          }
        } else {
          renderInspector();
          inspBody.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  /* ---------------- Legend & Controls ---------------- */
  function renderClassLegend() {
    const el = document.getElementById("class-legend");
    const items = Object.entries(DATA.meta.typeCounts);
    el.innerHTML = items.map(([cls, cnt]) => {
      const m = CLASS_META[cls] || { shape: "circle" };
      const c = classColor(cls);
      const off = !state.visibleClasses.has(cls);
      return `<button class="cls-item${off ? " off" : ""}" data-cls="${escapeHtml(cls)}" type="button">
        <span class="cls-dot shape-${m.shape}" style="background:${c}"></span>
        <span class="cls-label">${escapeHtml(DATA.classes[cls] || cls)}</span>
        <span class="cls-cnt">${cnt}</span>
      </button>`;
    }).join("");

    el.querySelectorAll(".cls-item").forEach(btn => {
      btn.addEventListener("click", () => {
        const cls = btn.dataset.cls;
        if (state.visibleClasses.has(cls)) state.visibleClasses.delete(cls);
        else state.visibleClasses.add(cls);
        document.querySelectorAll(".preset-chip").forEach(p => p.classList.remove("active"));
        renderClassLegend();
        buildSubgraph();
      });
    });
  }

  /* ---------------- Search Autocomplete ---------------- */
  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  const searchResults = document.getElementById("search-results");

  // Searches and saved IDs stay in the browser. Only explicitly copied IDs are shared.
  const mapEl = id => document.getElementById(id);
  const noteBox = mapEl("map-notice");
  let noticeTimer;
  function notice(message) {
    noteBox.textContent = message;
    noteBox.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => noteBox.hidden = true, 2400);
  }
  function readList(storage, key) {
    try {
      return JSON.parse(window[storage].getItem(key) || "[]").filter(id => nodeById.has(id));
    } catch { return []; }
  }
  const favorites = new Set(readList("localStorage","km-stars"));
  let recent = readList("sessionStorage","km-recent");
  function remember(id) {
    recent = [id,...recent.filter(item => item !== id)].slice(0,10);
    try { sessionStorage.setItem("km-recent", JSON.stringify(recent)); } catch {}
    savedPanel();
  }
  function savedPanel() {
    const group = (title, ids) => `<p>${title}</p>` + (ids.length ? ids.map(id =>
      `<button type="button" data-saved="${escapeHtml(id)}">${escapeHtml(nodeById.get(id).label)}</button>`).join("") : "아직 없습니다.");
    mapEl("saved-map").innerHTML = group("즐겨찾기 · 이 브라우저", [...favorites]) + group("최근 탐색 · 이 탭", recent);
  }
  mapEl("saved-map").onclick = event => {
    const id = event.target.dataset.saved;
    if (id) focusNodeAsRoot(id);
  };
  mapEl("clear-map").onclick = () => {
    recent = [];
    try { sessionStorage.removeItem("km-recent"); sessionStorage.removeItem("km-view"); } catch {}
    savedPanel();
    notice("최근 탐색 기록을 지웠습니다.");
  };
  function shareLink(fragment) {
    const url = location.origin + location.pathname + "#" + fragment;
    if (!navigator.clipboard?.writeText) return window.prompt("주소를 복사하세요.",url);
    navigator.clipboard.writeText(url).then(() => notice("링크를 복사했습니다."))
      .catch(() => window.prompt("주소를 복사하세요.",url));
  }
  mapEl("copy-pair").onclick = () => shareLink("compare=" + state.cmpDraftA + "," + state.cmpDraftB);
  inspBody.addEventListener("click",event => {
    const id = state.selectedNodeId;
    if (event.target.id === "copy-concept") shareLink(encodeURIComponent(id));
    if (event.target.id !== "star-concept") return;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    try { localStorage.setItem("km-stars",JSON.stringify([...favorites])); }
    catch { notice("브라우저 저장이 제한되어 현재 화면에서만 유지됩니다."); }
    savedPanel();
    event.target.setAttribute("aria-pressed",String(favorites.has(id)));
    event.target.textContent = favorites.has(id) ? "★ 즐겨찾기 해제" : "☆ 즐겨찾기";
  });
  function snapshot() {
    if (state.compareMode) return;
    const data = {root:state.rootId, depth:state.hopDepth, limit:state.maxNodes, layer:state.evidenceFilter,
      classes:[...state.visibleClasses], expanded:[...state.expandedIds]};
    try { sessionStorage.setItem("km-view", JSON.stringify(data)); } catch {}
  }
  window.addEventListener("pagehide",snapshot);
  function applyView(v) {
    focusNodeAsRoot(v.root);
    state.hopDepth = v.depth;
    state.maxNodes = v.limit;
    state.evidenceFilter = v.layer;
    state.visibleClasses = new Set(v.classes);
    state.expandedIds = new Set(v.expanded.filter(id => nodeById.has(id)));
    maxSlider.value = v.limit;
    maxVal.textContent = v.limit + "개";
    document.querySelectorAll(".seg-btn").forEach(b => b.classList.toggle("active",b.dataset.hop === String(v.depth)));
    document.querySelectorAll(".ev-pill").forEach(b => b.classList.toggle("active",b.dataset.ev === v.layer));
    document.querySelectorAll(".preset-chip").forEach(b => b.classList.remove("active"));
    renderClassLegend();
    buildSubgraph();
    renderInspector();
    notice("탐색 중심과 필터를 적용했습니다.");
  }
  mapEl("restore-map").onclick = () => {
    let v;
    try { v = JSON.parse(sessionStorage.getItem("km-view")); } catch {}
    if (!v || !nodeById.has(v.root) || !Array.isArray(v.classes) || !Array.isArray(v.expanded) ||
        ![1,2,3,"all"].includes(v.depth) || !Number.isInteger(v.limit) || v.limit<30 || v.limit>420 ||
        !Object.hasOwn(evCountsTotal,v.layer)) return notice("복원할 탐색 기록이 없습니다.");
    applyView(v);
  };
  mapEl("simple-map").onclick = () => {
    snapshot();
    applyView({root:state.selectedNodeId,depth:1,limit:30,layer:"all",classes:Object.keys(DATA.classes),expanded:[]});
  };
  function fullscreenUI() {
    const on = Boolean(document.fullscreenElement) || document.body.classList.contains("map-focus");
    mapEl("map-full").setAttribute("aria-pressed",String(on));
    mapEl("map-full").setAttribute("aria-label",on ? "전체 화면 종료" : "전체 화면");
    mapEl("map-full").title = on ? "전체 화면 종료" : "전체 화면";
    mapEl("map-full").querySelector("path").setAttribute("d", on
      ? "M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3"
      : "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6");
    resizeCanvas();
    fitToView(false);
  }
  document.addEventListener("fullscreenchange",fullscreenUI);
  mapEl("map-full").onclick = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (!document.body.classList.contains("map-focus") && document.fullscreenEnabled) {
      try { await document.documentElement.requestFullscreen(); return; } catch {}
    }
    document.body.classList.toggle("map-focus");
    fullscreenUI();
  };
  function downloadMap(blob, ext) {
    if (!blob) return notice("이미지를 저장할 수 없습니다.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "minseong-map-" + state.rootId + "." + ext;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
  }
  const mapColor = token => getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  mapEl("save-png").onclick = () => {
    const copy = document.createElement("canvas");
    copy.width = canvas.width; copy.height = canvas.height;
    const brush = copy.getContext("2d");
    brush.fillStyle = mapColor("--bg-canvas");
    brush.fillRect(0,0,copy.width,copy.height);
    brush.drawImage(canvas,0,0);
    copy.toBlob(blob => downloadMap(blob,"png"));
  };
  mapEl("save-svg").onclick = () => {
    const svg = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewW} ${viewH}" width="${viewW}" height="${viewH}">
      <rect width="100%" height="100%" fill="${mapColor("--bg-canvas")}"/>
      <g transform="translate(${cam.x} ${cam.y}) scale(${cam.zoom})">`];
    for (const {src,tgt,edge} of simEdges) svg.push(
      `<line x1="${src.x}" y1="${src.y}" x2="${tgt.x}" y2="${tgt.y}" stroke="${edge ? evColor(edge._ev) : mapColor("--accent")}" opacity=".55"/>`);
    for (const n of simNodes) {
      svg.push(`<circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${classColor(n.data.type)}"><title>${escapeHtml(n.data.label)}</title></circle>`);
      if (state.showLabels) svg.push(`<text x="${n.x+n.r+4}" y="${n.y+4}" fill="${mapColor("--text-primary")}" font-family="sans-serif" font-size="12">${escapeHtml(n.data.label)}</text>`);
    }
    downloadMap(new Blob([...svg,"</g></svg>"],{type:"image/svg+xml"}),"svg");
  };

  function runSearch(q) {
    const term = compact(q);
    searchClear.hidden = !term;
    if (!term) {
      searchResults.hidden = true;
      return;
    }
    const matches = [];
    for (const n of DATA.nodes) {
      if (searchMatch(n, term)) {
        let score = 0;
        if (compact(n.label) === term) score += 100;
        else if (compact(n.label).startsWith(term)) score += 60;
        else if (n.code && n.code.toLowerCase() === term) score += 90;
        else if (compact(n.label).includes(term)) score += 30;
        score += Math.min(15, n.deg * 0.25);
        matches.push({ node: n, score });
      }
    }
    matches.sort((a, b) => b.score - a.score);
    const top = matches.slice(0, 14);
    if (top.length === 0) {
      searchResults.innerHTML = `<div class="sr-empty">“${escapeHtml(q)}”에 해당하는 개념이 없습니다.</div>`;
    } else {
      searchResults.innerHTML = top.map(({ node }) => {
        const c = classColor(node.type);
        const sub = [DATA.classes[node.type] || node.type, node.alt ? node.alt.slice(0, 2).join("·") : "", `연결 ${node.deg}`].filter(Boolean).join(" · ");
        return `<button class="sr-item" role="option" data-id="${escapeHtml(node.id)}" type="button">
          <span class="sr-dot" style="background:${c}"></span>
          <div class="sr-main">
            <div class="sr-title">${escapeHtml(node.label)}</div>
            <div class="sr-meta">${escapeHtml(sub)}</div>
          </div>
        </button>`;
      }).join("");
    }
    searchResults.hidden = false;
    searchResults.querySelectorAll(".sr-item").forEach(btn => {
      btn.addEventListener("click", () => {
        focusNodeAsRoot(btn.dataset.id);
        searchResults.hidden = true;
        searchInput.blur();
      });
    });
  }

  document.querySelector(".search-wrap").addEventListener("keydown", e => {
    if (e.isComposing || searchResults.hidden) return;
    const items = [...searchResults.querySelectorAll(".sr-item")];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement);
    if (e.key === "Enter" && at < 0) { e.preventDefault(); items[0].click(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = at + (e.key === "ArrowDown" ? 1 : -1);
      (items[next] || searchInput).focus();
    }
  });
  searchInput.addEventListener("input", () => runSearch(searchInput.value));
  searchInput.addEventListener("focus", () => { if (searchInput.value.trim()) runSearch(searchInput.value); });
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    searchClear.hidden = true;
    searchResults.hidden = true;
    searchInput.focus();
  });
  document.addEventListener("click", e => {
    if (!e.target.closest(".search-wrap")) searchResults.hidden = true;
  });

  /* ---------------- Formula Common-Herb Comparison ---------------- */
  const compareModal = document.getElementById("compare-modal");
  const cmpInputA = document.getElementById("compare-input-a");
  const cmpInputB = document.getElementById("compare-input-b");
  const cmpDropA = document.getElementById("compare-drop-a");
  const cmpDropB = document.getElementById("compare-drop-b");
  const cmpSelA = document.getElementById("compare-selected-a");
  const cmpSelB = document.getElementById("compare-selected-b");
  const cmpResult = document.getElementById("compare-result");

  function computeComparison(aId, bId) {
    const mapA = herbsByFormula.get(aId) || new Map();
    const mapB = herbsByFormula.get(bId) || new Map();
    const shared = new Set(), onlyA = new Set(), onlyB = new Set();
    for (const h of mapA.keys()) {
      if (mapB.has(h)) shared.add(h);
      else onlyA.add(h);
    }
    for (const h of mapB.keys()) {
      if (!mapA.has(h)) onlyB.add(h);
    }
    const unionCount = shared.size + onlyA.size + onlyB.size;
    const jaccard = unionCount > 0 ? Math.round((shared.size / unionCount) * 100) : 0;

    // Look for direct ontology comparison statement between A and B
    const directEdges = DATA.edges.filter(e =>
      (e.s === aId && e.o === bId) || (e.s === bId && e.o === aId)
    );
    return { aId, bId, shared, onlyA, onlyB, jaccard, mapA, mapB, directEdges };
  }

  // Find up to three shortest concept paths. Keep parallel citations together.
  function shortestPaths(start, end) {
    const queue = [start], distance = new Map([[start, 0]]), parents = new Map();
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i], depth = distance.get(here);
      if (depth >= distance.get(end)) break;
      for (const { otherId: next } of adj.get(here)) {
        if (!distance.has(next)) {
          distance.set(next, depth + 1);
          parents.set(next, new Set());
          queue.push(next);
        }
        if (distance.get(next) === depth + 1) parents.get(next).add(here);
      }
    }
    const paths = [];
    function trace(id, tail) {
      if (paths.length >= 3) return;
      if (id === start) paths.push([id, ...tail]);
      else for (const prev of parents.get(id) || []) trace(prev, [id, ...tail]);
    }
    trace(end, []);
    return paths;
  }

  const study = document.getElementById("study");
  const studyEl = id => document.getElementById(id);
  const labelOf = id => escapeHtml(nodeById.get(id).label);
  const studyLink = (url, title) => url
    ? `<a href="${escapeHtml(resolveWikiUrl(url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)} ↗</a>` : "";
  const studyNode = id => `<button type="button" class="study-node" data-focus="${escapeHtml(id)}">${labelOf(id)}</button>`;
  const comparePair = e => `<button type="button" data-pair="${e._idx}">두 처방 비교</button>`;
  function sourceNote(e) {
    const url = getSrcUrl(e);
    const base = e.loc ? "/" + getPath(e.loc).replace(/^docs\//, "") : url;
    return `<div>${renderMarkdown(getDesc(e) || getScope(e), base)}</div>${studyLink(url, "출처 보기")}`;
  }

  const concepts = [...DATA.nodes].sort((a,b) => a.label.localeCompare(b.label, "ko"));
  const endpoints = ["출발", "도착"].map((title, i) => {
    const box = document.createElement("div");
    box.innerHTML = `<label>${title} 개념<input class="study-field" type="search" placeholder="이름이나 경혈 코드로 검색"></label>
      <select class="study-field" aria-label="${title} 개념 선택"></select>`;
    studyEl("endpoints").append(box);
    const input = box.querySelector("input"), select = box.querySelector("select");
    function fill() {
      const term = compact(input.value);
      const matches = concepts.filter(n => searchMatch(n, term));
      matches.sort((a,b) => Number(b.label === term) - Number(a.label === term));
      select.replaceChildren(...matches.map(n => new Option(n.label + " · " + DATA.classes[n.type], n.id)));
      if (!matches.length) select.add(new Option("검색 결과가 없습니다", ""));
      studyEl("routes-result").replaceChildren();
    }
    input.oninput = fill;
    select.onchange = () => studyEl("routes-result").replaceChildren();
    return { select, fill };
  });
  function findRoutes() {
    const [a,b] = endpoints.map(item => item.select.value);
    const result = studyEl("routes-result");
    if (!a || !b || a === b) {
      result.textContent = "서로 다른 개념 두 가지를 골라 주세요.";
      return;
    }
    const paths = shortestPaths(a,b);
    if (!paths.length) {
      result.textContent = "현재 자료에서 두 개념을 잇는 경로를 찾지 못했습니다.";
      return;
    }
    result.innerHTML = `<p>최단 거리 ${paths[0].length-1}단계 · 최대 세 경로를 보여드립니다. 개념을 누르면 지도로 돌아갑니다.</p>` +
      paths.map((path, i) => `<article class="study-card"><strong>경로 ${i+1}</strong><br>` +
        path.map((id,j) => {
          const steps = adj.get(id).filter(r => r.otherId === path[j+1]).map(r => {
            const e = DATA.edges[r.edgeIdx];
            return `<details><summary>${e.s === id ? "↓" : "↑"} ${escapeHtml(DATA.predicates[e.p])} · ${EV_META[e._ev].label}</summary>
              ${sourceNote(e)} ${nodeById.get(e.s).type === "Formula" && nodeById.get(e.o).type === "Formula" ? comparePair(e) : ""}</details>`;
          });
          return studyNode(id) + steps.join("");
        }).join("") + "</article>").join("");
  }
  studyEl("find-route").onclick = findRoutes;

  // Only explicit changes in the text define a lineage, never herb overlap.
  const changes = {explicitAddition:"가미", explicitRemoval:"약재를 뺌", explicitDoseIncrease:"증량"};
  const lineage = DATA.edges.filter(e => Object.hasOwn(changes,e.p));
  const roots = [...new Set(lineage.map(e => e.s))].filter(id => !lineage.some(e => e.o === id));
  const familySelect = studyEl("family-select");
  roots.sort((a,b) => nodeById.get(a).label.localeCompare(nodeById.get(b).label, "ko"));
  for (const id of roots) familySelect.add(new Option(nodeById.get(id).label, id));
  if (roots.includes("sijunzi-shifang")) familySelect.value = "sijunzi-shifang";
  function familyTree(id, seen = []) {
    if (seen.includes(id)) return "";
    const branches = lineage.filter(e => e.s === id);
    const siblings = branches.length === 2 ?
      `<button type="button" data-siblings="${escapeHtml(id)}">두 갈래 비교</button>` : "";
    return branches.map(e =>
      `<div class="study-branch"><div class="study-step">↓ ${changes[e.p]} · ${studyNode(e.o)}</div>
        ${seen.some(parent => lineage.some(r => r.s === parent && r.o === id && r.d === e.d))
          ? studyLink(getSrcUrl(e), "출처 보기") : sourceNote(e)}
        ${comparePair(e)}${familyTree(e.o, [...seen,id])}</div>`).join("") + siblings;
  }
  familySelect.onchange = () => {
    studyEl("family-tree").innerHTML = `<div class="study-card">${studyNode(familySelect.value)}${familyTree(familySelect.value)}</div>`;
  };
  // Quotations for graph passages come from the same recordsFormula statements
  // as the inspector. The Korean readings and cross-references are editorial.
  const readings = new Map(Object.entries({
    "jinkui-06-002": ["혈비와 감각 저하", "혈비로 맥이 전반적으로 약하고 몸의 감각이 둔해 풍비와 비슷한 경우에 황기계지오물탕을 들었습니다.", "不仁은 손발이 차다는 뜻과 달리 살갗의 감각이 무뎌진 상태를 가리킵니다."],
    "jinkui-06-013": ["허로와 복통", "허로로 배 안이 당기고 아프며 가슴이 뛰거나 코피가 나고, 꿈에 정액을 흘리며 팔다리가 쑤시고 손발이 달아오르며 목과 입이 마를 때 소건중탕을 들었습니다.", "裏急은 배 속이 팽팽하게 당기는 느낌입니다. 바로 다음 조문에도 이 표현이 나옵니다."],
    "jinkui-06-014": ["허로와 여러 허증", "허로로 배 속이 당기고 여러 허증이 겹친 경우에 황기건중탕을 들었습니다.", "소건중탕에 황기를 더한 까닭을 諸不足에서 읽을 수 있습니다. 괄호에는 숨참과 복부 팽만에 따라 약재를 달리한 기록도 있습니다."],
    "jinkui-06-015": ["요통과 배뇨 곤란", "허로로 허리가 아프고 아랫배가 당기며 소변이 잘 나오지 않는 경우에 팔미신기환을 들었습니다.", "小便不利는 소변을 보기 어려운 상태입니다. 횟수가 잦다는 小便數와 구별해 읽습니다."],
    "jinkui-06-017": ["허번과 불면", "허로로 마음이 들떠 편치 않고 잠을 이루지 못할 때 산조인탕을 들었습니다.", "虛煩 앞에 虛勞가 놓였습니다. 오래 지친 뒤에도 마음이 가라앉지 않아 잠들기 어려운 경과를 함께 봅니다."],
    "jinkui-07-010": ["기운이 치밀고 목이 불편할 때", "기운이 거세게 위로 치밀고 목구멍이 불편할 때 역기를 가라앉히는 처방으로 맥문동탕을 들었습니다.", "咽喉不利 앞에 大逆上氣가 나옵니다. 목에 무엇이 걸린 듯하다는 부인잡병편의 표현과 비교해 보세요."],
    "jinkui-20-005": ["임신 중 복통", "임신 중에 배가 오그라들듯 아픈 경우에 당귀작약산을 들었습니다.", "懷妊은 임신 중이라는 시점을 분명히 합니다. 산후 복통은 다음 편에서 따로 다룹니다."],
    "jinkui-22-005": ["목에 걸린 듯한 느낌", "여성의 목 안에 구운 고기 한 점이 걸린 듯한 경우에 반하후박탕을 들었습니다.", "如有는 ‘있는 듯하다’는 뜻입니다. 목 안에서 느끼는 감각을 음식에 빗대어 적었습니다."],
    "sasang-sinchuk-13-29": ["식후 더부룩함과 다리 힘", "태음인이 식사 뒤 명치가 막히고 그득하며 다리에 힘이 없는 경우에 공진흑원단·녹용대보탕·태음조위탕·조위승청탕을 들었습니다.", "痞滿은 여기서 식후의 그득한 느낌을 가리킵니다. 腿脚無力까지 한 문장에 담았습니다."],
    "sasang-sinchuk-13-30": ["설사와 한열", "태음인의 설사를 표한증과 표열증으로 나누어 각각 태음조위탕과 갈근나복자탕을 들었습니다.", "같은 설사라도 表寒과 表熱을 구분합니다. 앞 조문의 식후비만과는 살피는 기준이 다릅니다."],
    "shanghan-012": ["땀이 나며 바람이 싫을 때", "태양중풍에서 양맥은 뜨고 음맥은 약하며 열과 땀이 저절로 나고, 추위와 바람을 싫어하며 코에서 소리가 나고 헛구역질할 때 계지탕을 들었습니다.", "汗自出과 惡風이 함께 나옵니다. 제31조에서는 바람이 싫어도 땀이 나지 않습니다."],
    "shanghan-029": ["다리 당김과 회복 순서", "땀이 저절로 나고 소변이 잦으며 다리가 당긴 환자에게 발한을 시도한 뒤 손발이 차가워진 상황입니다. 양기를 회복해 발이 따뜻해진 뒤 작약감초탕으로 다리의 당김을 푸는 순서를 적었습니다.", "若는 조건을 나타냅니다. 이어지는 위기불화와 거듭 땀을 낸 경우에도 각기 다른 경과를 설명합니다."],
    "shanghan-031": ["목덜미와 등이 뻣뻣할 때", "태양병에 목덜미와 등이 뻣뻣하고 땀이 나지 않으며 바람을 싫어할 때 갈근탕을 들었습니다.", "項背는 목덜미에서 등으로 이어지는 부위입니다. 땀이 나는지까지 짚어 보세요."],
    "shanghan-040": ["헛구역질과 기침", "겉의 병이 풀리지 않고 명치 아래 수기가 있어 헛구역질하고 열이 나며 기침하는 경우에 소청룡탕을 들었습니다.", "或 뒤의 갈증·설사·목메임·배뇨 곤란·숨참은 경우에 따라 달리 나타나는 증상입니다."],
    "shanghan-096": ["한열의 왕래와 식욕", "추웠다 더웠다 하고 가슴과 옆구리가 그득하며 말없이 음식을 꺼리고 가슴이 답답해 자주 구역질할 때 소시호탕을 들었습니다.", "식욕이 떨어진 시점과 한열이 오가는 경과를 함께 적었습니다. 或 아래에는 구역질이 없는 경우도 나옵니다."],
    "shanghan-100": ["배가 당기며 아플 때", "상한에 양맥이 껄끄럽고 음맥이 팽팽하며 배가 당기고 아플 때 소건중탕을 먼저 쓰고 낫지 않으면 소시호탕을 쓴다고 했습니다.", "先과 不差者가 앞뒤를 정합니다. 두 처방 사이에 먼저 쓴 처방에 대한 반응을 살피는 과정이 있습니다."],
    "shanghan-149": ["명치가 그득할 때의 통증", "구토와 발열이 있는 환자에게 하법을 쓴 뒤의 경과입니다. 명치가 그득하고 단단하며 아픈 경우는 결흉으로, 그득하기만 하고 아프지 않은 경우는 비로 나누어 후자에 반하사심탕을 들었습니다.", "但滿而不痛의 但은 ‘다만’이라는 뜻입니다. 같은 그득함에서 통증의 유무를 가려 읽습니다."]
  }));
  const extraTexts = {
    rest: ["《황제내경》 소문 · 역조론", "胃不和則臥不安", "위가 조화롭지 못하면 편안히 눕지 못합니다.", "臥는 눕는 동작입니다. 이 대목은 기운이 거슬러 오르고 누우면 불편한 상황을 다룹니다. 잠을 이루지 못한다는 不得眠과 나란히 읽어 보세요.", "/classics/huangdi-neijing/#selected-clinical-passages"],
    labor: ["《비위론》 비위승쇠론", "形體勞役則脾病，脾病則怠惰嗜臥，四肢不收，大便泄瀉。", "몸을 지나치게 쓰면 비가 병들고, 나른해 자꾸 눕고 싶으며 팔다리에 힘이 빠지고 설사를 한다고 했습니다.", "嗜臥는 자꾸 눕고 싶은 상태입니다. 일하는 양이 늘어난 뒤 팔다리의 힘과 대변이 함께 달라졌는지 살펴봅니다.", "/classics/piwei-lun/#intake-and-function"],
    back: ["《동의보감》 외형편 · 요통유십", "有腎虛有痰飮有食積有挫閃有瘀血有風有寒有濕有濕熱有氣凡十種", "요통을 신허·담음·식적·좌섬·어혈·풍·한·습·습열·기의 열 가지로 나누었습니다.", "허리를 삐끗한 계기에 주목한 좌섬과 허약해진 경과를 살핀 신허를 비교해 보세요.", "/conditions/low-back-pain/#ten-types-low-back-pain"],
    cold: ["《상한론》 궐음병 · 제351조", "手足厥寒，脈細欲絕者，當歸四逆湯主之。", "손발이 몹시 차고 맥이 가늘어 끊어질 듯한 경우에 당귀사역탕을 들었습니다.", "厥寒과 細欲絕을 함께 기록했습니다. 손발의 온도와 진찰에서 살핀 맥의 양상이 한 쌍입니다.", "/classics/shanghanlun/clauses/jueyin/#clause-351"],
    birth: ["《금궤요략》 부인산후병 · 21.1 발췌", "亡津液，胃燥，故大便難。", "진액을 잃어 위가 건조해지므로 대변을 보기 어렵다고 했습니다.", "산후에 생기는 세 가지 병을 묻고 답하는 대목입니다. 출혈과 땀에 관한 앞 문장에 이어 배변의 변화를 설명합니다.", "/classics/jinkui-yaolue/chapters/postpartum/#clause-21-001"],
    urine: ["《금궤요략》 폐위폐옹해수상기 · 7.5 발췌", "其人不渴，必遺尿，小便數。", "그 사람은 갈증이 없고 소변이 새며 소변을 자주 본다고 했습니다.", "폐위에 거품 섞인 침을 뱉으면서 기침은 하지 않는 경우입니다. 遺尿는 새는 현상, 數는 횟수를 가리킵니다.", "/classics/jinkui-yaolue/chapters/lung-cough/#clause-07-005"]
  };
  const passages = new Map();
  for (const [id,[theme,meaning,note]] of readings) {
    const node = nodeById.get(id);
    if (!node) continue;
    const records = DATA.edges.filter(e => e.s === id && e.p === "recordsFormula");
    if (!records.length) continue;
    const book = id.startsWith("sasang") ? "《동의수세보원》 " : "";
    passages.set(id, {title:book + node.label + " · " + theme, meaning, note,
      quote:getDesc(records[0]).replace(/^>\s*/, ""), url:node.page, records});
  }
  for (const [id,[title,quote,meaning,note,url]] of Object.entries(extraTexts)) {
    passages.set(id, {title,quote,meaning,note,url,records:[]});
  }
  function passageContent(id) {
    const p = passages.get(id);
    if (!p) return "";
    return `<blockquote lang="zh-Hant">${escapeHtml(p.quote)}</blockquote>
      <strong>우리말 풀이</strong><p>${escapeHtml(p.meaning)}</p>
      <strong>읽을 대목</strong><p>${escapeHtml(p.note)}</p>
      ${studyLink(p.url, "출전과 앞뒤 문맥")}
      ${p.records.length ? `<div class="clinical-links">지도에서 보기 ${p.records.map(e => studyNode(e.o)).join("")}</div>` : ""}`;
  }
  const themes = [
    ["fatigue","만성피로","평소 하던 일을 마친 뒤 기운이 돌아오기까지 얼마나 걸리시나요? 입맛과 수면, 팔다리에 힘이 빠지는 때를 함께 살펴봅니다.", "labor jinkui-06-013 jinkui-06-014", "/clinical-reasoning/fatigue/", "/network/fatigue-acupoints/"],
    ["epigastric-fullness","소화불량","식후 명치가 그득한가요? 누를 때 아픈지, 트림이나 메스꺼움이 함께 오는지에 따라 살펴볼 대목이 달라집니다.", "shanghan-149 sasang-sinchuk-13-29 rest", "/clinical-reasoning/dyspepsia/", "/network/dyspepsia-acupoints/"],
    ["insomnia","불면","잠들기까지 오래 걸리시나요, 잠이 든 뒤 자주 깨시나요? 눕기 전 속이 불편한 날과 몸이 지쳐도 잠이 오지 않는 날을 구분해 봅니다.", "jinkui-06-017 rest", "/clinical-reasoning/insomnia/", "/network/insomnia-acupoints/"],
    ["back","허리통증","무거운 물건을 든 직후부터 아팠는지, 오래 서 있으면 서서히 아파지는지 떠올려 보세요. 십종요통에서 발병 계기와 동반 증상을 비교할 수 있습니다.", "back jinkui-06-015", "/clinical-reasoning/low-back-pain/", "/network/low-back-pain-acupoints/"],
    ["cold-sensation","손발냉증","추울 때만 손발이 차가운지, 따뜻한 곳에서도 냉감이 남는지 살핍니다. 피부색이 변하는 때와 감각이 둔해지는 때도 구분해 보세요.", "cold jinkui-06-002", "/conditions/cold-hands-feet/"],
    ["birth","산후피로","출산 뒤 잠을 나누어 자면서 더 피곤해졌는지, 땀과 식사량, 배변은 어떻게 달라졌는지 출산 전과 비교해 봅니다.", "birth labor", "/symptom-integrated/postpartum-fatigue-pain/"],
    ["urine","잦은 소변","한 번에 보는 소변량과 하루 횟수를 나누어 기록해 보세요. 밤에 소변이 마려워 깬 때와 잠에서 깬 김에 화장실에 간 때도 구별합니다.", "urine jinkui-06-015 shanghan-029", "/conditions/frequent-urination/", "/acupuncture-integrated/points-for-urinary/"]
  ];
  const relatedReading = {
    agitation:"jinkui-06-017 shanghan-029", anxiety:"jinkui-06-017", belching:"rest",
    "chest-oppression":"shanghan-096", dizziness:"urine", "dry-mouth":"jinkui-06-013",
    globus:"jinkui-22-005 jinkui-07-010", "heat-sensation":"shanghan-012",
    "loose-stool":"labor sasang-sinchuk-13-30", nausea:"shanghan-096 shanghan-040",
    palpitation:"jinkui-06-013 shanghan-096", "poor-appetite":"labor shanghan-096",
    "sour-regurgitation":"rest"
  };
  const followUp = {
    back: [["신허요통과 청아원","/formulas/cheongawon/"],["좌섬요통과 여신탕","/formulas/yeosin-tang/"],["어혈요통과 파혈산동탕","/formulas/pahyeol-sandong-tang/"]],
    birth: [["출산 후 회복과 출혈","/conditions/postpartum-recovery/#symptoms"],["산후에 땀이 날 때","/conditions/postpartum-sweating/"],["아기를 들 때 손목이 아프다면","/conditions/postpartum-wrist-pain/"]],
    urine: [["갑자기 참기 어려울 때","/conditions/overactive-bladder/"],["밤에 자주 깰 때","/conditions/nocturia/"],["배뇨량 기록법","/conditions/frequent-urination/#frequency-volume"],["먼저 진료가 필요한 신호","/conditions/frequent-urination/#_4"]]
  };
  const clinicalSelect = studyEl("symptom-select");
  const readingSelect = studyEl("reading-select");
  const symptoms = concepts.filter(n => n.type === "Symptom");
  for (const n of symptoms) clinicalSelect.add(new Option(n.label, n.id.slice(8)));
  for (const [id,title] of themes) {
    if (!nodeById.has("symptom-" + id)) clinicalSelect.add(new Option(title,id));
  }
  clinicalSelect.value = "fatigue";
  const topicButtons = studyEl("clinical-topics");
  topicButtons.innerHTML = themes.map(([id,title]) =>
    `<button type="button" data-theme-id="${id}">${title}</button>`).join("");
  function patternPanel(edge) {
    const id = edge.s;
    const edges = adj.get(id).map(r => DATA.edges[r.edgeIdx]);
    const peers = edges.filter(e => e.p === "hasSymptomContext" && e.o !== edge.o);
    const principles = edges.filter(e => e.p === "hasTraditionalTreatmentPrinciple");
    const formulas = edges.filter(e => e.p === "hasTraditionalPatternContext" && e.o === id);
    const rows = formulas.map(e => {
      const herbs = [...(herbsByFormula.get(e.s)?.keys() || [])];
      return `<details><summary>${labelOf(e.s)}</summary>
        ${sourceNote(e)}<div class="clinical-links">${studyNode(e.s)}</div>
        ${herbs.length ? `<p>구성 본초 · ${herbs.length}미</p><div class="clinical-links">${herbs.map(studyNode).join("")}</div>` : ""}
      </details>`;
    });
    return `<article class="study-card">
      <div class="clinical-links">${studyNode(id)}</div>
      ${peers.length ? `<p>함께 살피는 증상 · ${peers.map(e => labelOf(e.o)).join(" · ")}</p>` : ""}
      <details><summary>변증의 근거와 출처</summary>${sourceNote(edge)}</details>
      ${principles.map(e => `<div class="clinical-links">치법 ${studyNode(e.o)}</div>`).join("")}
      ${rows.length ? "<p>처방별 배합과 출전</p>" + rows.join("") : studyLink(nodeById.get(id).page,"변증 해설")}
    </article>`;
  }
  function showClinical(key) {
    clinicalSelect.value = key;
    for (const b of topicButtons.children) b.setAttribute("aria-pressed",String(b.dataset.themeId === key));
    const node = nodeById.get("symptom-" + key);
    const theme = themes.find(t => t[0] === key);
    const edges = node ? adj.get(node.id).map(r => DATA.edges[r.edgeIdx])
      .filter(e => e.p === "hasSymptomContext" && e.o === node.id) : [];
    const readingIds = (theme?.[3] || relatedReading[key] || "").split(" ").filter(id => passages.has(id));
    const source = theme?.[4] || node?.page;
    studyEl("clinical-result").innerHTML = `
      ${theme ? `<p>${escapeHtml(theme[2])}</p>` : ""}
      <div class="clinical-links">${node ? studyNode(node.id) : ""} ${studyLink(source,"증상 해설")} ${studyLink(theme?.[5],"경혈과 배혈")}</div>
      ${followUp[key] ? `<h3>증상에 따라 이어 읽기</h3><div class="clinical-links">${followUp[key].map(([title,url]) => studyLink(url,title)).join("")}</div>` : ""}
      ${readingIds.length ? `<h3>함께 읽는 고전</h3>${readingIds.map(id =>
        `<details class="reading"><summary>${escapeHtml(passages.get(id).title)}</summary>${passageContent(id)}</details>`).join("")}` : ""}
      ${edges.length ? `<h3>변증별로 살펴보기</h3>${edges.map(patternPanel).join("")}` : ""}`;
    study.scrollTop = 0;
  }
  clinicalSelect.onchange = () => showClinical(clinicalSelect.value);
  topicButtons.onclick = event => {
    if (event.target.dataset.themeId) showClinical(event.target.dataset.themeId);
  };
  for (const [id,p] of passages) readingSelect.add(new Option(p.title,id));
  function showReading(id) {
    readingSelect.value = id;
    const p = passages.get(id);
    studyEl("reading-result").innerHTML = `<article class="study-card reading"><strong>${escapeHtml(p.title)}</strong>
      ${passageContent(id)}</article>`;
    study.scrollTop = 0;
  }
  readingSelect.onchange = () => showReading(readingSelect.value);
  function readingActions(node) {
    const ids = node.type === "ClassicalPassage" ? [node.id] :
      (adj.get(node.id) || []).map(r => DATA.edges[r.edgeIdx]).filter(e => e.p === "recordsFormula").map(e => e.s);
    if (node.type === "Symptom") return '<button class="btn-secondary" data-clinical>증상에서 살펴보기</button>';
    return ids.filter(id => passages.has(id)).map(id =>
      `<button class="btn-secondary" data-reading="${escapeHtml(id)}">원문과 풀이 · ${labelOf(id)}</button>`).join("");
  }

  const views = {clinical:"clinical", reading:"reading", route:"routes", family:"families"};
  function studyView(active) {
    for (const [key,id] of Object.entries(views)) {
      studyEl(id).hidden = active !== key;
      studyEl(key + "-tab").setAttribute("aria-pressed", String(active === key));
    }
    if (active === "clinical") showClinical(clinicalSelect.value || "fatigue");
    if (active === "reading") showReading(readingSelect.value);
    if (active === "route" || active === "family") prepareRoutes();
    study.scrollTop = 0;
  }
  for (const key of Object.keys(views)) studyEl(key + "-tab").onclick = () => studyView(key);
  studyEl("study-close").onclick = () => study.close();
  function prepareRoutes() {
    if (!endpoints[0].select.length) {
      endpoints.forEach(item => item.fill());
      endpoints[0].select.value = state.selectedNodeId || state.rootId;
      endpoints[1].select.value = endpoints[0].select.value === "ginseng" ? "sinking-middle-qi" : "ginseng";
      familySelect.onchange();
      findRoutes();
    }
  }
  function openStudy(view) {
    studyView(view);
    study.showModal();
    studyEl(view + "-tab").focus();
  }
  studyEl("study-open").onclick = () => openStudy("route");
  studyEl("clinical-open").onclick = () => openStudy("clinical");
  inspBody.addEventListener("click", event => {
    const btn = event.target.closest("[data-clinical],[data-reading]");
    if (!btn) return;
    if (btn.dataset.reading) {
      readingSelect.value = btn.dataset.reading;
      openStudy("reading");
    } else {
      clinicalSelect.value = state.selectedNodeId.slice(8);
      openStudy("clinical");
    }
  });
  function showPair(e) {
    state.cmpDraftA = e.s;
    state.cmpDraftB = e.o;
    openCompareModal();
  }
  study.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.focus) {
      study.close();
      focusNodeAsRoot(button.dataset.focus);
    } else if (button.dataset.siblings) {
      const [a,b] = lineage.filter(e => e.s === button.dataset.siblings);
      study.close();
      showPair({s:a.o, o:b.o});
    } else if (button.dataset.pair) {
      study.close();
      showPair(DATA.edges[button.dataset.pair]);
    }
  };

  const pairSelect = studyEl("clinical-pairs");
  pairSelect.add(new Option("처방 두 가지를 직접 고르거나 감별 기록을 선택하세요", ""));
  DATA.edges.filter(e => e.p === "differentiatesFormula")
    .map(e => new Option(nodeById.get(e.s).label + " ↔ " + nodeById.get(e.o).label, e._idx))
    .sort((a,b) => a.text.localeCompare(b.text,"ko")).forEach(option => pairSelect.add(option));
  pairSelect.onchange = () => {
    if (pairSelect.value) {
      showPair(DATA.edges[pairSelect.value]);
      cmpResult.scrollIntoView({block:"start"});
    }
  };
  let doseProfiles;
  function clinicalCard(node) {
    const records = adj.get(node.id).map(r => DATA.edges[r.edgeIdx]).filter(e =>
      e.s === node.id && ["hasTraditionalPatternContext","recordsHerbAdjustment","formulaOfConstitution"].includes(e.p));
    return `<article class="study-card"><strong>${labelOf(node.id)}</strong>
      <p>${escapeHtml(node.def || "")}</p>
      ${records.map(e => `<details><summary>${escapeHtml(DATA.predicates[e.p])} · ${labelOf(e.o)}</summary>${sourceNote(e)}</details>`).join("")}
      <div data-dose="${escapeHtml(node.id)}"></div>${studyLink(node.page, "관련 문서")}</article>`;
  }
  async function fillDoses() {
    try {
      doseProfiles ||= fetch("../assets/ai/formula-dose-profiles.json").then(r => r.json());
      const {profiles} = await doseProfiles;
      for (const slot of cmpResult.querySelectorAll("[data-dose]")) {
        const record = profiles.find(p => p.record.formula_id === slot.dataset.dose)?.record;
        if (record) slot.innerHTML = `<details><summary>원문 약량 · ${escapeHtml(record.edition)}</summary>
          <p>${escapeHtml(record.quote)}</p>원서에 적힌 한 제의 분량입니다. ${studyLink(record.primary_source,"원문")}</details>`;
      }
    } catch { doseProfiles = null; } // Optional supplement; keep local comparison usable offline.
  }

  function renderCompareModal() {
    const nA = nodeById.get(state.cmpDraftA);
    const nB = nodeById.get(state.cmpDraftB);
    if (!nA || !nB) return;
    function selectedLabel(n) {
      const count = herbsByFormula.get(n.id)?.size;
      return n.label + (count ? ` (본초 ${count}미)` : " (구성 미등록)");
    }
    cmpSelA.textContent = selectedLabel(nA);
    cmpSelB.textContent = selectedLabel(nB);

    const cmp = computeComparison(nA.id, nB.id);
    const herbChip = id => {
      const h = nodeById.get(id);
      return `<button class="herb-chip" data-jump-herb="${escapeHtml(id)}" type="button">${escapeHtml(h ? h.label : id)}</button>`;
    };

    const nameA = nA.label.split("—")[0].trim();
    const nameB = nB.label.split("—")[0].trim();

    const html = [];
    const pair = cmp.directEdges.find(e => e.p === "differentiatesFormula");
    pairSelect.value = pair ? String(pair._idx) : "";
    for (const de of cmp.directEdges) {
      html.push(`<div class="study-card"><strong>${de.p === "differentiatesFormula" ? "임상 감별" : escapeHtml(DATA.predicates[de.p])}</strong>
        ${sourceNote(de)}</div>`);
    }
    const common = lineage.find(e => e.o === nA.id && nA !== nB &&
      lineage.some(other => other.s === e.s && other.o === nB.id));
    if (common) {
      const notes = [nA,nB].map(n => {
        const edge = lineage.find(e => e.s === common.s && e.o === n.id);
        return `<div><strong>${labelOf(n.id)}</strong>${sourceNote(edge)}</div>`;
      });
      html.push(`<div class="study-card"><strong>같은 원방에서 갈라진 두 처방 · ${labelOf(common.s)}</strong>
        <div class="study-grid">${notes.join("")}</div></div>`);
    }
    if (!common && !cmp.directEdges.length) html.push("<p class='study-label'>두 수록형을 직접 감별한 기록은 없습니다. 각 처방의 출전과 병증을 함께 살펴보세요.</p>");
    html.push(`<div class="study-grid">${clinicalCard(nA)}${clinicalCard(nB)}</div>`);
    if (!cmp.mapA.size || !cmp.mapB.size) {
      html.push('<p class="cmp-note-box">구성 본초가 등록되지 않은 수록형이 있어 유사도와 약재 차이를 계산할 수 없습니다.</p>');
    } else {
      html.push(`<div class="cmp-metrics">
        <div class="cmp-metric-card shared"><div class="cmp-metric-val">${cmp.shared.size}</div><div class="cmp-metric-lbl">공통 본초</div></div>
        <div class="cmp-metric-card only-a"><div class="cmp-metric-val">${cmp.onlyA.size}</div><div class="cmp-metric-lbl">${escapeHtml(nameA)} 단독</div></div>
        <div class="cmp-metric-card only-b"><div class="cmp-metric-val">${cmp.onlyB.size}</div><div class="cmp-metric-lbl">${escapeHtml(nameB)} 단독</div></div>
        <div class="cmp-metric-card"><div class="cmp-metric-val">${cmp.jaccard}%</div><div class="cmp-metric-lbl">본초 유사도 (Jaccard)</div></div>
      </div>`);

      // Subtle Elegant Venn SVG (generous center lens)
      html.push(`<div class="cmp-venn-wrap">
        <svg viewBox="0 0 360 132" width="350" height="128" aria-label="두 처방 본초 교집합 다이어그램">
          <circle cx="144" cy="66" r="56" fill="var(--cmp-a)" fill-opacity="0.16" stroke="var(--cmp-a)" stroke-width="1.8" />
          <circle cx="216" cy="66" r="56" fill="var(--cmp-b)" fill-opacity="0.16" stroke="var(--cmp-b)" stroke-width="1.8" />
          <text x="116" y="62" text-anchor="middle" font-family="Noto Serif KR, serif" font-size="18" font-weight="700" fill="var(--cmp-a)">${cmp.onlyA.size}</text>
          <text x="116" y="80" text-anchor="middle" font-size="10" fill="var(--text-muted)">A 단독</text>
          <text x="180" y="62" text-anchor="middle" font-family="Noto Serif KR, serif" font-size="22" font-weight="700" fill="var(--cmp-shared)">${cmp.shared.size}</text>
          <text x="180" y="81" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--cmp-shared)">공통</text>
          <text x="244" y="62" text-anchor="middle" font-family="Noto Serif KR, serif" font-size="18" font-weight="700" fill="var(--cmp-b)">${cmp.onlyB.size}</text>
          <text x="244" y="80" text-anchor="middle" font-size="10" fill="var(--text-muted)">B 단독</text>
        </svg>
      </div>`);

      html.push(`<div class="cmp-cols">
        <div class="cmp-col only-a"><h3><span>${escapeHtml(nameA)} 단독</span><span class="mono-meta">${cmp.onlyA.size}</span></h3>
          <div class="herb-tag-list">${cmp.onlyA.size ? Array.from(cmp.onlyA).map(herbChip).join("") : '<span class="mono-meta">없음</span>'}</div>
        </div>
        <div class="cmp-col shared"><h3><span>공통 본초</span><span class="mono-meta">${cmp.shared.size}</span></h3>
          <div class="herb-tag-list">${cmp.shared.size ? Array.from(cmp.shared).map(herbChip).join("") : '<span class="mono-meta">공통 약미 없음</span>'}</div>
        </div>
        <div class="cmp-col only-b"><h3><span>${escapeHtml(nameB)} 단독</span><span class="mono-meta">${cmp.onlyB.size}</span></h3>
          <div class="herb-tag-list">${cmp.onlyB.size ? Array.from(cmp.onlyB).map(herbChip).join("") : '<span class="mono-meta">없음</span>'}</div>
        </div>
      </div>`);

    }
    cmpResult.innerHTML = html.join("");
    fillDoses();
    cmpResult.querySelectorAll("[data-jump-herb]").forEach(btn => {
      btn.addEventListener("click", () => {
        closeCompareModal();
        focusNodeAsRoot(btn.dataset.jumpHerb);
      });
    });
  }

  function setupFormulaPicker(inputEl, dropEl, which) {
    function show(q) {
      const term = compact(q);
      const list = formulas
        .filter(f => !term || searchMatch(f, term))
        .slice(0, 18);
      dropEl.innerHTML = list.map(f =>
        `<button class="picker-opt" type="button" data-fid="${escapeHtml(f.id)}">${escapeHtml(f.label)} <span class="mono-meta">(${(herbsByFormula.get(f.id) || new Map()).size}미)</span></button>`
      ).join("") || `<div class="sr-empty">검색 결과 없음</div>`;
      dropEl.hidden = false;
      dropEl.querySelectorAll(".picker-opt").forEach(btn => {
        btn.addEventListener("click", () => {
          if (which === "a") state.cmpDraftA = btn.dataset.fid;
          else state.cmpDraftB = btn.dataset.fid;
          inputEl.value = "";
          dropEl.hidden = true;
          renderCompareModal();
        });
      });
    }
    inputEl.addEventListener("input", () => show(inputEl.value));
    inputEl.addEventListener("focus", () => show(inputEl.value));
    document.addEventListener("click", e => {
      if (!e.target.closest(".picker-input-wrap")) dropEl.hidden = true;
    });
  }

  function openCompareModal() {
    compareModal.hidden = false;
    compareModal.querySelector(".compare-body").scrollTop = 0;
    renderCompareModal();
  }
  function closeCompareModal() { compareModal.hidden = true; }

  setupFormulaPicker(cmpInputA, cmpDropA, "a");
  setupFormulaPicker(cmpInputB, cmpDropB, "b");

  document.getElementById("btn-open-compare").addEventListener("click", openCompareModal);
  document.getElementById("btn-reopen-compare").addEventListener("click", openCompareModal);
  document.getElementById("btn-close-compare").addEventListener("click", closeCompareModal);
  document.getElementById("btn-compare-cancel").addEventListener("click", closeCompareModal);
  compareModal.addEventListener("click", e => { if (e.target === compareModal) closeCompareModal(); });

  document.getElementById("btn-swap-compare").addEventListener("click", () => {
    const tmp = state.cmpDraftA; state.cmpDraftA = state.cmpDraftB; state.cmpDraftB = tmp;
    renderCompareModal();
  });

  document.querySelectorAll(".compare-preset-chip").forEach(ch => {
    ch.addEventListener("click", () => {
      state.cmpDraftA = ch.dataset.a;
      state.cmpDraftB = ch.dataset.b;
      renderCompareModal();
    });
  });

  document.getElementById("btn-apply-compare-graph").addEventListener("click", () => {
    const cmp = computeComparison(state.cmpDraftA, state.cmpDraftB);
    state.compareMode = cmp;
    state.selectedNodeId = cmp.aId;
    state.selectedEdgeIdx = cmp.directEdges.length ? cmp.directEdges[0]._idx : null;
    closeCompareModal();
    const banner = document.getElementById("compare-mode-banner");
    banner.hidden = false;
    const nA = nodeById.get(cmp.aId), nB = nodeById.get(cmp.bId);
    document.getElementById("compare-mode-summary").textContent =
      `${nA.label.split("—")[0].trim()} ↔ ${nB.label.split("—")[0].trim()} · ` +
      (cmp.mapA.size && cmp.mapB.size ? `공통 ${cmp.shared.size}미 (${cmp.jaccard}%)` : "구성 자료 부족");
    buildSubgraph();
    renderInspector();
  });

  document.getElementById("btn-exit-compare-mode").addEventListener("click", () => {
    state.compareMode = null;
    document.getElementById("compare-mode-banner").hidden = true;
    buildSubgraph();
    renderInspector();
  });

  /* ---------------- Toolbar & Panel Event Bindings ---------------- */
  document.getElementById("btn-sidebar-toggle").addEventListener("click", () => {
    leftPanel.classList.toggle("collapsed");
    const open = !leftPanel.classList.contains("collapsed");
    document.getElementById("btn-sidebar-toggle").setAttribute("aria-expanded", String(open));
    if (isMobile() && open) inspector.classList.add("collapsed");
    setTimeout(() => fitToView(false), 200);
  });

  document.getElementById("btn-inspector-close").addEventListener("click", () => {
    inspector.classList.add("collapsed");
    inspector.classList.remove("sheet-expanded");
  });

  // Mobile sheet expand/collapse handle
  document.getElementById("sheet-handle").addEventListener("click", () => {
    if (isMobile()) inspector.classList.toggle("sheet-expanded");
  });

  // Theme Toggle
  document.getElementById("btn-theme-toggle").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = state.theme;
    document.getElementById("icon-moon").hidden = state.theme === "dark";
    document.getElementById("icon-sun").hidden = state.theme === "light";
    renderClassLegend();
    renderInspector();
  });

  // Seed chips
  document.querySelectorAll(".seed-chip").forEach(ch => {
    ch.addEventListener("click", () => focusNodeAsRoot(ch.dataset.node));
  });

  // Hop depth segmented buttons
  document.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.compareMode = null;
      document.getElementById("compare-mode-banner").hidden = true;
      state.hopDepth = btn.dataset.hop === "all" ? "all" : Number(btn.dataset.hop);
      buildSubgraph();
    });
  });

  // Max nodes slider
  const maxSlider = document.getElementById("max-nodes-slider");
  const maxVal = document.getElementById("max-nodes-val");
  maxSlider.addEventListener("input", () => {
    maxVal.textContent = maxSlider.value + "개";
  });
  maxSlider.addEventListener("change", () => {
    state.maxNodes = Number(maxSlider.value);
    buildSubgraph();
  });

  document.getElementById("toggle-labels").addEventListener("change", e => {
    state.showLabels = e.target.checked;
  });
  document.getElementById("toggle-physics").addEventListener("change", e => {
    state.physicsOn = e.target.checked;
    if (state.physicsOn) alpha = Math.max(alpha, 0.5);
  });

  // Evidence layer filter pills
  document.querySelectorAll(".ev-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".ev-pill").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.evidenceFilter = btn.dataset.ev;
      if (state.hopDepth !== "all" && !state.compareMode) {
        buildSubgraph();
      }
    });
  });

  // Class presets
  document.querySelectorAll(".preset-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-chip").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const preset = CLASS_PRESETS[btn.dataset.preset];
      state.visibleClasses = preset ? new Set(preset) : new Set(Object.keys(DATA.classes));
      renderClassLegend();
      buildSubgraph();
    });
  });

  document.getElementById("btn-classes-all").addEventListener("click", () => {
    state.visibleClasses = new Set(Object.keys(DATA.classes));
    document.querySelectorAll(".preset-chip").forEach(b => b.classList.toggle("active", b.dataset.preset === "all"));
    renderClassLegend();
    buildSubgraph();
  });

  // Bottom dock controls
  document.getElementById("btn-zoom-in").addEventListener("click", () => {
    const newZ = Math.min(3.6, cam.targetZoom * 1.25);
    cam.targetX = viewW / 2 - ((viewW / 2 - cam.targetX) / cam.targetZoom) * newZ;
    cam.targetY = viewH / 2 - ((viewH / 2 - cam.targetY) / cam.targetZoom) * newZ;
    cam.targetZoom = newZ;
  });
  document.getElementById("btn-zoom-out").addEventListener("click", () => {
    const newZ = Math.max(0.18, cam.targetZoom * 0.8);
    cam.targetX = viewW / 2 - ((viewW / 2 - cam.targetX) / cam.targetZoom) * newZ;
    cam.targetY = viewH / 2 - ((viewH / 2 - cam.targetY) / cam.targetZoom) * newZ;
    cam.targetZoom = newZ;
  });
  document.getElementById("btn-fit").addEventListener("click", () => fitToView(false));
  document.getElementById("btn-recenter").addEventListener("click", () => {
    const rn = simNodeMap.get(state.rootId);
    if (rn) {
      cam.targetX = viewW / 2 - rn.x * cam.targetZoom;
      cam.targetY = viewH / 2 - rn.y * cam.targetZoom;
    } else fitToView(false);
  });
  document.getElementById("btn-reheat").addEventListener("click", () => {
    alpha = 1.0;
    state.physicsOn = true;
    document.getElementById("toggle-physics").checked = true;
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", e => {
    if (study.open) return;
    if (e.key === "Escape") {
      if (!compareModal.hidden) closeCompareModal();
      else searchResults.hidden = true;
    } else if (e.key === "/" && document.activeElement !== searchInput && compareModal.hidden) {
      e.preventDefault();
      searchInput.focus();
    }
  });

  window.addEventListener("resize", () => {
    resizeCanvas();
    fitToView(false);
  });

  /* ---------------- Bootstrap ---------------- */
  function init() {
    resizeCanvas();

    // Mobile starts with left panel collapsed for maximum canvas breathing room
    if (isMobile()) {
      leftPanel.classList.add("collapsed");
      document.getElementById("btn-sidebar-toggle").setAttribute("aria-expanded", "false");
    }

    function followUrl() {
      const fragment = location.hash.slice(1);
      const id = fragment || new URLSearchParams(location.search).get("concept");
      if (fragment.startsWith("compare=")) {
        const pair = fragment.slice(8).split(",");
        if (pair.length === 2 && pair.every(key => nodeById.get(key)?.type === "Formula")) {
          showPair({s:pair[0],o:pair[1]});
          return;
        }
      }
      closeCompareModal();
      focusNodeAsRoot(nodeById.has(id) ? id : "sijunzi-guofang", false);
    }
    window.addEventListener("hashchange",followUrl);
    savedPanel();
    renderClassLegend();
    buildSubgraph();
    renderInspector();

    document.querySelectorAll(".seed-chip").forEach(ch => {
      ch.classList.toggle("active", ch.dataset.node === state.rootId);
    });

    if (location.hash || location.search) followUrl();

    // Smooth fade out loading screen
    setTimeout(() => {
      const ov = document.getElementById("loading-overlay");
      if (ov) ov.classList.add("done");
    }, 180);

    requestAnimationFrame(loop);
  }

  init();
})();
