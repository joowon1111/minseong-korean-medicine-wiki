import json
import re
import collections


ONT_PREFIX = "https://wiki.minseong.co.kr/assets/ai/ontology.jsonld#"
WIKI_PREFIX = "https://wiki.minseong.co.kr/"


def val(x):
    if x is None:
        return None
    if isinstance(x, dict):
        if "@value" in x:
            return x["@value"]
        if "@id" in x:
            return x["@id"]
    return x


def short_id(iri):
    if not iri:
        return ""
    s = str(iri)
    if s.startswith(ONT_PREFIX):
        return s[len(ONT_PREFIX):]
    if s.startswith("km:"):
        return s[3:]
    return s


def short_wiki_url(iri):
    if not iri:
        return ""
    s = str(iri)
    if s.startswith(WIKI_PREFIX):
        return "/" + s[len(WIKI_PREFIX):]
    return s


def write_map_data(raw, destination):
    graph = raw["@graph"]
    scheme = None
    classes = {}
    predicates = {}
    nodes = []
    edges = []

    url_domains = collections.Counter()


    # Track statement IDs and classical passage texts
    for item in graph:
        t = item.get("@type")
        if t == "skos:ConceptScheme":
            scheme = {
                "title": val(item.get("dcterms:title")),
                "version": val(item.get("dcterms:hasVersion")),
                "scopeNote": val(item.get("skos:scopeNote")),
                "seeAlso": val(item.get("rdfs:seeAlso")),
            }
        elif t == "rdfs:Class":
            cid = short_id(item.get("@id"))
            classes[cid] = val(item.get("rdfs:label")) or cid
        elif t == "rdf:Property":
            pid = short_id(item.get("@id"))
            dom = short_id(val(item.get("rdfs:domain")))
            rng = short_id(val(item.get("rdfs:range")))
            predicates[pid] = {
                "label": val(item.get("rdfs:label")) or pid,
                "domain": dom,
                "range": rng,
            }

    # Build node list
    node_ids = set()
    for item in graph:
        t = item.get("@type")
        if isinstance(t, list):
            cls = next((short_id(x) for x in t if x != "skos:Concept"), "Concept")
            nid = short_id(item.get("@id"))
            node_ids.add(nid)
            alt = item.get("skos:altLabel")
            if isinstance(alt, list):
                alts = [val(a) for a in alt if val(a)]
            elif alt:
                alts = [val(alt)]
            else:
                alts = []

            node = {
                "id": nid,
                "type": cls,
                "label": val(item.get("skos:prefLabel")) or nid,
                "def": val(item.get("skos:definition")) or "",
                "page": short_wiki_url(val(item.get("foaf:page"))),
            }
            if alts:
                node["alt"] = alts
            notation = val(item.get("skos:notation"))
            if notation:
                node["code"] = notation
            sl = val(item.get("km:sourceLayer"))
            if sl:
                node["srcLayer"] = sl
            fs = val(item.get("km:formulationStatus"))
            if fs:
                node["formStatus"] = fs
            nodes.append(node)

    # Deduplicate description strings in a pool to shrink file size dramatically!
    desc_pool = []
    desc_index = {}
    scope_pool = []
    scope_index = {}
    src_pool = []
    src_index = {}
    locator_pool = []
    locator_index = {}
    path_pool = []
    path_index = {}

    def intern(pool, idx_map, text):
        if not text:
            return -1
        if text not in idx_map:
            idx_map[text] = len(pool)
            pool.append(text)
        return idx_map[text]

    # Inspect and collect edges
    for item in graph:
        if item.get("@type") != "rdf:Statement":
            continue
        subj = short_id(val(item.get("rdf:subject")))
        pred = short_id(val(item.get("rdf:predicate")))
        obj = short_id(val(item.get("rdf:object")))
        if subj not in node_ids or obj not in node_ids:
            raise ValueError(item["@id"])

        desc = val(item.get("dcterms:description")) or ""
        scope = val(item.get("skos:scopeNote")) or ""
        src_url = short_wiki_url(val(item.get("dcterms:source")))
        ev = val(item.get("km:evidenceLayer")) or ""

        for m in re.findall(r"https?://([^/\s\)\]\>\"'`]+)", desc):
            url_domains[m.lower()] += 1


        # Compact locator: keep path, anchor, line_start/line_end, sha256
        loc_raw = val(item.get("km:sourceLocator"))
        loc = None
        if isinstance(loc_raw, dict):
            sp = loc_raw.get("source_path") or loc_raw.get("path") or ""
            anc = loc_raw.get("anchor") or ""
            sha = loc_raw.get("source_sha256") or ""
            matches = loc_raw.get("matches") or []
            ln = None
            if matches and isinstance(matches[0], dict):
                ls = matches[0].get("line_start")
                le = matches[0].get("line_end")
                if ls is not None:
                    ln = f"{ls}" if ls == le or le is None else f"{ls}-{le}"
            loc_obj = {}
            if sp:
                loc_obj["p"] = intern(path_pool, path_index, sp)
            if anc:
                loc_obj["a"] = anc
            if ln:
                loc_obj["l"] = ln
            if sha:
                loc_obj["h"] = sha
            if loc_obj:
                loc = loc_obj

        edge = {
            "id": short_id(item["@id"]),
            "locator": intern(locator_pool, locator_index, json.dumps(loc_raw, ensure_ascii=False, separators=(",", ":"))),
            "s": subj,
            "p": pred,
            "o": obj,
            "d": intern(desc_pool, desc_index, desc),
            "n": intern(scope_pool, scope_index, scope),
            "u": intern(src_pool, src_index, src_url),
        }
        if ev:
            edge["e"] = ev
        if loc:
            edge["loc"] = loc

        an = val(item.get("km:assessmentNote"))
        if an:
            edge["an"] = an

        # Capture modern research / external reference flags honestly from text only
        has_pub = bool(re.search(r"pubmed|ncbi\.nlm\.nih\.gov|doi\.org|10\.\d{4,}/|kci\.go\.kr|dbpia|pubmed\s*id|pmid", desc, re.I))
        if has_pub:
            edge["extRef"] = True

        # Check sasangAssessment / coSymptom / comparePattern
        sa = val(item.get("km:sasangAssessment"))
        if isinstance(sa, dict):
            edge["sa"] = sa

        edges.append(edge)

    # Filter predicates to only those used in edges (keep full map metadata)
    used_preds = sorted(set(e["p"] for e in edges))
    pred_labels = {pid: predicates[pid]["label"] for pid in used_preds if pid in predicates}

    # Check degree and count stats
    type_counts = collections.Counter(n["type"] for n in nodes)
    ev_counts = collections.Counter(e.get("e", "unspecified") for e in edges)
    ext_ref_count = sum(1 for e in edges if e.get("extRef"))

    payload = {
        "scheme": scheme,
        "meta": {
            "sourceUrl": "https://wiki.minseong.co.kr/assets/ai/ontology.jsonld",
            "nodeCount": len(nodes),
            "edgeCount": len(edges),
            "classCount": len(type_counts),
            "predicateCount": len(used_preds),
            "extRefCount": ext_ref_count,
            "typeCounts": dict(type_counts.most_common()),
            "evidenceCounts": dict(ev_counts.most_common()),
            "domains": dict(url_domains),
            "wikiBase": "https://wiki.minseong.co.kr",
        },
        "classes": classes,
        "predicates": pred_labels,
        "pools": {
            "d": desc_pool,
            "n": scope_pool,
            "u": src_pool,
            "p": path_pool,
            "locators": [json.loads(x) for x in locator_pool],
        },
        "nodes": nodes,
        "edges": edges,
    }

    if len(node_ids) != len(nodes) or len({e["id"] for e in edges}) != len(edges):
        raise ValueError("Duplicate graph identifier")
    destination.parent.mkdir(parents=True, exist_ok=True)
    write_term_index(payload, destination.with_name("map-index.html"))
    destination.write_text("window.MINSEONG_ONTOLOGY = " + json.dumps(
        payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")


def write_term_index(payload, destination):
    """Generate the text alternative from the same nodes and source-qualified edges."""
    from datetime import datetime, timezone
    from hashlib import sha256
    from html import escape
    from urllib.parse import urljoin

    nodes = {n['id']: n for n in payload['nodes']}
    groups = collections.defaultdict(list)
    relations = collections.defaultdict(list)
    for node in nodes.values():
        if not node['page'] or not node['def']:
            raise ValueError('Missing concept page or definition: ' + node['id'])
        groups[node['type']].append(node)
    for edge in payload['edges']:
        if edge['u'] < 0 or not payload['pools']['u'][edge['u']]:
            raise ValueError('Missing statement source: ' + edge['id'])
        relations[edge['s']].append((edge, edge['o'], '→'))
        relations[edge['o']].append((edge, edge['s'], '←'))
    isolated = nodes.keys() - relations.keys()
    if isolated:
        raise ValueError('Isolated concepts: ' + ', '.join(sorted(isolated)))

    base = WIKI_PREFIX + 'network/'
    url = base + 'map-index.html'
    version = sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:12]
    date = datetime.now(timezone.utc).date().isoformat()
    title = '한의학 지식지도 개념 색인'
    schema = {'@context': 'https://schema.org', '@type': 'DefinedTermSet',
              '@id': url, 'name': title, 'inLanguage': 'ko', 'version': version,
              'isBasedOn': payload['meta']['sourceUrl'], 'hasDefinedTerm': []}
    nav, body = [], []
    for kind, entries in sorted(groups.items()):
        label = escape(payload['classes'][kind])
        nav.append(f'<a href="#group-{kind}">{label} {len(entries)}</a>')
        body.append(f'<h2 id="group-{kind}">{label} <a href="#top">처음으로 ↑</a></h2>')
        for n in sorted(entries, key=lambda x: (x['label'], x['id'])):
            key = n['id']
            schema['hasDefinedTerm'].append({
                '@type': 'DefinedTerm', '@id': url + '#' + key, 'name': n['label'],
                'termCode': key, 'sameAs': ONT_PREFIX + key, 'description': n['def'],
                'url': url + '#' + key, 'inDefinedTermSet': {'@id': url},
                'subjectOf': {'@type': 'WebPage', 'url': urljoin(base, n['page'])}})
            body.append(f'<article id="{key}"><h3>{escape(n["label"])}</h3>'
                        f'<a href="map.html?concept={key}">지도에서 보기</a> · '
                        f'<a href="{escape(n["page"])}">본문</a> · <a href="#{key}">고유 주소</a>'
                        f'<p>{escape(n["def"])}</p><details><summary>관계와 출처 {len(relations[key])}건</summary><ul>')
            for e, peer, arrow in relations[key]:
                src = escape(payload['pools']['u'][e['u']])
                predicate = escape(payload['predicates'][e['p']])
                body.append(f'<li>{arrow} {predicate} · <a href="#{peer}">{escape(nodes[peer]["label"])}</a>'
                            f' · <a href="{src}">출처</a></li>')
            body.append('</ul></details></article>')
    ld = json.dumps(schema, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    from pathlib import Path
    from string import Template
    template = Path(__file__).resolve().parents[1] / 'docs/network/map-index.html'
    page = Template(template.read_text(encoding='utf-8')).substitute(
        url=url, title=title, ld=ld, count=f'{len(nodes):,}', edges=f'{len(payload["edges"]):,}',
        date=date, version=version, nav=' '.join(nav), body=''.join(body))
    destination.write_text(page, encoding='utf-8')
