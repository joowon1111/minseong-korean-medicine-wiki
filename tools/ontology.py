"""Export source-qualified editorial concepts as SKOS and RDF statements.

Document links remain in the navigation graph. Only explicitly curated records
become ontology concepts; assertions retain their source and scope as RDF
reification, rather than losing their qualifications in bare semantic triples.
"""
from pathlib import Path
import hashlib
import json
import re
from urllib.parse import urlsplit
from sasang_symptom_contexts import (context_concepts, export_context,
                                     validate_sasang_assessments)

BASE = 'https://wiki.minseong.co.kr'
RESOURCE = BASE + '/assets/ai/ontology.jsonld'
TYPES = {
    'Formula': '처방 수록형', 'Herb': '본초', 'Pattern': '한의학 변증',
    'TreatmentPrinciple': '치법',
    'Symptom': '증상 호소',
    'Constitution': '사상체질', 'SasangLearningGroup': '사상의학 학습 병증군',
    'SasangPhysiology': '사상의학 전통 생리',
    'SasangAssessmentDomain': '사상의학 소증 평가 영역',
    'SasangPatternCategory': '사상의학 병증 분류 범주',
    'Acupoint': '경혈', 'Meridian': '경맥', 'ClassicalPassage': '고전 조문',
}
IDENTIFIER = re.compile(r'^[a-z][a-z0-9-]*$')

SYMPTOM_FIELDS = {
    'co_symptoms_to_assess': ('coSymptomToAssess', 'Symptom'),
    'compare_patterns': ('comparePattern', 'Pattern'),
}


def validate_symptom_relations(data, concepts, docs):
    """Validate assessment context, never diagnostic criteria or prescriptions."""
    predicates = data['predicates']
    sasang_patterns = {r['subject'] for r in data['statements']
                       if r['predicate'] == 'patternOfConstitution'}
    for key, predicate in predicates.items():
        if 'Symptom' in (predicate['domain'], predicate['range']):
            if (key != 'hasSymptomContext' or predicate['domain'] != 'Pattern'
                    or predicate['range'] != 'Symptom'):
                raise ValueError('Unsupported symptom inference predicate: ' + key)
    pairs = {(r['subject'], r['object'], r['source'], r['quote']) for r in data['statements']
             if r['predicate'] == 'hasSymptomContext'}
    for r in data['statements']:
        if r['predicate'] != 'hasSymptomContext':
            if 'symptom_context' in r:
                raise ValueError('Misplaced symptom context: ' + r['id'])
            continue
        context = r.get('symptom_context')
        expected = set(SYMPTOM_FIELDS) | {'assessment_note', 'inference_policy', 'supporting_passages'}
        if (not isinstance(context, dict) or set(context) != expected
                or context.get('inference_policy') != 'context-only'
                or not isinstance(context.get('assessment_note'), str)
                or not context['assessment_note'].strip()
                or r.get('evidence_layer') != 'editorial-classification'):
            raise ValueError('Missing/invalid symptom assessment context: ' + r['id'])
        passages = context['supporting_passages']
        if not isinstance(passages, list) or not passages:
            raise ValueError('Missing assessment evidence: ' + r['id'])
        for passage in passages:
            if not isinstance(passage, dict) or set(passage) != {'source', 'quote'}:
                raise ValueError('Invalid assessment evidence: ' + r['id'])
            source_excerpt(passage['source'], passage['quote'], docs)
        for field, (_, kind) in SYMPTOM_FIELDS.items():
            values = context[field]
            if (not isinstance(values, list) or not values
                    or any(not isinstance(key, str) for key in values)
                    or len(values) != len(set(values))):
                raise ValueError('Invalid symptom context references: ' + r['id'])
            for key in values:
                if (key not in concepts or concepts[key]['type'] != kind
                        or key in (r['subject'], r['object']) or key in sasang_patterns):
                    raise ValueError('Wrong symptom context reference: ' + r['id'])
                if kind == 'Symptom' and (r['subject'], key, r['source'], r['quote']) not in pairs:
                    raise ValueError('Uncurated co-symptom: ' + r['id'])
        # Sasang contexts require a separate, source-qualified design retaining
        # constitution, ordinary symptoms and current pattern assessment.
        if r['subject'] in sasang_patterns:
            raise ValueError('General symptom context cannot classify Sasang: ' + r['id'])


EVIDENCE_LAYERS = frozenset({
    'classical-text', 'later-formulary', 'clinical-guideline',
    'editorial-classification',
})
SASANG_PREDICATES = {
    'patternOfConstitution', 'formulaOfConstitution',
    'learningGroupOfConstitution', 'isSubpatternOf',
    'hasTraditionalPhysiology', 'considersOrdinarySymptom',
    'hasSasangLocation', 'hasSasangCourse', 'hasHistoricalFormulaContext',
    'hasSasangAssessmentContext',
}


def validate_sasang_relations(data, concepts):
    """Preserve evidence layers and reject incompatible classification routes.

    This checks graph integrity, not clinical truth. Source excerpts remain
    mandatory, and no inferred triples or automatic prescriptions are emitted.
    """
    for c in concepts.values():
        if 'source_layer' in c and (not isinstance(c['source_layer'], str) or c['source_layer'] not in EVIDENCE_LAYERS):
            raise ValueError('Unknown concept source layer: ' + c['id'])
        if 'formulation_status' in c and (c['type'] != 'Formula'
                or c['formulation_status'] not in ('name-only', 'documented-composition')):
            raise ValueError('Invalid formulation status: ' + c['id'])
    members, parents = {}, {}
    for r in data['statements']:
        sub, obj = concepts[r['subject']], concepts[r['object']]
        layer = r.get('evidence_layer')
        needs_layer = (r['predicate'] in SASANG_PREDICATES
                       or 'source_layer' in sub or 'source_layer' in obj)
        if (needs_layer and layer is None) or (layer is not None and (not isinstance(layer, str) or layer not in EVIDENCE_LAYERS)):
            raise ValueError('Missing/unknown evidence layer: ' + r['id'])
        if r['predicate'] == 'learningGroupOfConstitution' and layer != 'editorial-classification':
            raise ValueError('Learning group must retain editorial layer: ' + r['id'])
        if r['predicate'] in ('containsHerb', 'formulaOfConstitution', 'hasTraditionalPatternContext'):
            if 'source_layer' in sub and layer != sub['source_layer']:
                raise ValueError('Formula source layer mismatch: ' + r['id'])
        if r['predicate'] == 'containsHerb' and sub.get('formulation_status') == 'name-only':
            raise ValueError('Name-only formula cannot carry ingredients: ' + r['id'])
        if r['predicate'] == 'hasSasangLocation' and r['object'] not in ('sasang-category-exterior', 'sasang-category-interior'):
            raise ValueError('Wrong Sasang location category: ' + r['id'])
        if r['predicate'] == 'hasSasangCourse' and r['object'] not in ('sasang-category-sun', 'sasang-category-yeok'):
            raise ValueError('Wrong Sasang course category: ' + r['id'])
        if r['predicate'] == 'recordsFormula' and 'source_layer' in obj:
            if layer != 'classical-text' or obj['source_layer'] != 'classical-text':
                raise ValueError('Classical mention cannot identify a later recipe: ' + r['id'])
        if r['predicate'] in ('patternOfConstitution', 'formulaOfConstitution', 'learningGroupOfConstitution'):
            members.setdefault(r['subject'], set()).add(r['object'])
        if r['predicate'] == 'isSubpatternOf':
            parents.setdefault(r['subject'], set()).add(r['object'])
    for key, values in members.items():
        if len(values) != 1:
            raise ValueError('Conflicting Sasang constitution: ' + key)
    for r in data['statements']:
        if r['predicate'] in ('isSubpatternOf', 'hasTraditionalPatternContext'):
            a, b = members.get(r['subject']), members.get(r['object'])
            if r['predicate'] == 'isSubpatternOf' and (not a or not b):
                raise ValueError('Pattern hierarchy needs explicit constitution membership: ' + r['id'])
            if a and b and a != b:
                raise ValueError('Cross-constitution pattern route: ' + r['id'])
    active, done = set(), set()
    def visit(key):
        if key in active:
            raise ValueError('Cyclic Sasang pattern hierarchy: ' + key)
        if key in done:
            return
        active.add(key)
        for parent in parents.get(key, ()):
            visit(parent)
        active.remove(key)
        done.add(key)
    for key in parents:
        visit(key)


def visible_source(file: Path, *, preserve_offsets=False) -> str:
    """Return source prose without metadata, hidden markup or code examples."""
    text = file.read_text(encoding='utf-8-sig')
    def remove(value):
        return ''.join('\n' if c == '\n' else ' ' for c in value) if preserve_offsets else ''
    if text.startswith('---'):
        parts = text.split('---', 2)
        if len(parts) == 3:
            text = remove(text[:len(text) - len(parts[2])]) + parts[2]
    text = re.sub(r'<!--.*?(?:-->|\Z)', lambda m: remove(m[0]), text, flags=re.S)
    text = re.sub(r'<(script|style|template)\b[^>]*>.*?(?:</\1\s*>|\Z)',
                  lambda m: remove(m[0]), text, flags=re.I | re.S)
    lines = []
    fence = None
    for line in text.splitlines(keepends=True):
        marker = re.match(r'^[ ]{0,3}(`{3,}|~{3,})', line)
        if fence:
            if re.fullmatch(r'[ ]{0,3}' + re.escape(fence[0])
                            + '{' + str(len(fence)) + r',}[ \t]*', line.rstrip('\r\n')):
                fence = None
            lines.append(remove(line))
            continue
        if marker:
            fence = marker.group(1)
            lines.append(remove(line))
            continue
        if line.startswith(('    ', '\t')):
            lines.append(remove(line))
            continue
        lines.append(line)
    return re.sub(r'(`+).*?\1', lambda m: remove(m[0]), ''.join(lines))


def source_locator(reference: str, quote: str, docs: Path) -> dict:
    """Bind a visible excerpt to all exact positions in its source section.

    Positions count Python Unicode code points in UTF-8-sig decoded Markdown
    with universal newlines. They are not PDF, classical edition or HTML offsets.
    Masking excluded text retains positions and prevents hidden-text matches.
    """
    source_excerpt(reference, quote, docs)
    parts = urlsplit(reference)
    file = docs / parts.path
    text = file.read_text(encoding='utf-8-sig')
    masked = visible_source(file, preserve_offsets=True)
    start, end = 0, len(masked)
    if parts.fragment:
        heading = re.search(r'^(#{1,6})[ \t]+[^\n]*\{#' + re.escape(parts.fragment)
                            + r'\}[^\n]*(?:\n|$)', masked, flags=re.M)
        start = heading.end()
        boundary = re.search(r'^#{1,' + str(len(heading[1])) + r'}[ \t]+',
                             masked[start:], flags=re.M)
        if boundary:
            end = start + boundary.start()
    matches = []
    cursor = start
    while (pos := masked.find(quote, cursor, end)) >= 0:
        stop = pos + len(quote)
        # Masked whitespace must never manufacture an excerpt in hidden content.
        if text[pos:stop] == quote:
            matches.append({'start': pos, 'end': stop,
                            'line_start': text.count('\n', 0, pos) + 1,
                            'line_end': text.count('\n', 0, stop - 1) + 1,
                            'prefix': text[max(start, pos - 80):pos],
                            'suffix': text[stop:min(end, stop + 80)]})
        cursor = pos + 1
    if not matches:
        raise ValueError('Excerpt has no exact source coordinates: ' + reference)
    return {'source_path': parts.path, 'anchor': parts.fragment,
            'representation': 'source-markdown-utf8-sig-lf-v1',
            'offset_unit': 'unicode-codepoint', 'end_exclusive': True,
            'source_sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
            'text_sha256': hashlib.sha256(text.encode('utf-8')).hexdigest(),
            'matches': matches}


def source_url(reference: str, docs: Path) -> str:
    """Require a real public Markdown source and, when used, an explicit anchor."""
    parts = urlsplit(reference)
    path = Path(parts.path)
    if (parts.scheme or parts.netloc or parts.query or path.is_absolute()
            or '..' in path.parts or path.suffix != '.md'):
        raise ValueError(f'Invalid ontology source: {reference}')
    file = docs / path
    if not file.is_file():
        raise ValueError(f'Missing ontology source: {reference}')
    try:
        file.resolve().relative_to(docs.resolve())
    except ValueError:
        raise ValueError(f'Ontology source escapes public docs: {reference}')
    if parts.fragment:
        text = visible_source(file)
        anchors = set(re.findall(r'\{#([^}\s]+)\}', text))
        anchors.update(re.findall(r'''\bid=["']([^"']+)["']''', text))
        if parts.fragment not in anchors:
            raise ValueError(f'Missing explicit ontology anchor: {reference}')
    relative = path.as_posix()[:-3]
    if relative == 'index':
        relative = ''
    elif relative.endswith('/index'):
        relative = relative[:-6]
    url = BASE + '/' + (relative + '/' if relative else '')
    return url + ('#' + parts.fragment if parts.fragment else '')


def source_excerpt(reference: str, quote: str, docs: Path) -> str:
    """Require an exact excerpt in the cited visible heading section."""
    source_url(reference, docs)
    if not isinstance(quote, str) or not quote.strip():
        raise ValueError(f'Missing ontology excerpt: {reference}')
    parts = urlsplit(reference)
    passage = visible_source(docs / parts.path)
    if parts.fragment:
        heading = re.search(
            r'^(#{1,6})[ \t]+[^\n]*\{#' + re.escape(parts.fragment)
            + r'\}[^\n]*(?:\n|$)', passage, flags=re.M)
        if heading is None:
            raise ValueError(f'Ontology excerpt needs an explicit Markdown heading: {reference}')
        passage = passage[heading.end():]
        boundary = re.search(r'^#{1,' + str(len(heading.group(1))) + r'}[ \t]+',
                             passage, flags=re.M)
        if boundary:
            passage = passage[:boundary.start()]
    if quote not in passage:
        raise ValueError(f'Stale/misplaced ontology excerpt: {reference}')
    return quote


def build_ontology(docs: Path, source: Path) -> tuple[dict, dict]:
    data = json.loads(source.read_text(encoding='utf-8'))
    if data['version'] != '1.0':
        raise ValueError('Unsupported ontology source version')
    concepts = {}
    for item in data['concepts']:
        key = item['id']
        if not IDENTIFIER.fullmatch(key) or key in concepts:
            raise ValueError(f'Invalid/duplicate ontology concept: {key}')
        if item['type'] not in TYPES:
            raise ValueError(f'Unknown ontology type: {item["type"]}')
        if not item['label'].strip() or not item['definition'].strip():
            raise ValueError(f'Missing ontology label/definition: {key}')
        source_url(item['page'], docs)
        concepts[key] = item
    predicates = data['predicates']
    for key, item in predicates.items():
        if not re.fullmatch(r'[a-z][a-zA-Z]+', key):
            raise ValueError(f'Invalid ontology predicate: {key}')
        if item['domain'] not in TYPES or item['range'] not in TYPES:
            raise ValueError(f'Unknown domain/range: {key}')
        if not item['label'].strip() or not item['definition'].strip():
            raise ValueError(f'Missing ontology predicate definition: {key}')
    seen = set()
    triples = set()
    for item in data['statements']:
        if not IDENTIFIER.fullmatch(item['id'].lower()) or item['id'] in seen:
            raise ValueError(f'Invalid/duplicate ontology statement: {item["id"]}')
        seen.add(item['id'])
        if item['subject'] not in concepts or item['object'] not in concepts:
            raise ValueError(f'Dangling ontology statement: {item["id"]}')
        if item['predicate'] not in predicates:
            raise ValueError(f'Unknown ontology predicate: {item["predicate"]}')
        predicate = predicates[item['predicate']]
        if (concepts[item['subject']]['type'] != predicate['domain']
                or concepts[item['object']]['type'] != predicate['range']):
            raise ValueError(f'Ontology domain/range mismatch: {item["id"]}')
        key = (item['subject'], item['predicate'], item['object'], item['source'], item['scope'])
        if key in triples or item['subject'] == item['object']:
            raise ValueError(f'Duplicate/self ontology statement: {item["id"]}')
        triples.add(key)
        if not item['scope'].strip():
            raise ValueError(f'Missing ontology scope: {item["id"]}')
        source_excerpt(item['source'], item.get('quote'), docs)

    validate_sasang_relations(data, concepts)
    validate_symptom_relations(data, concepts, docs)
    validate_sasang_assessments(data, concepts, docs)

    namespace = RESOURCE + '#'
    scheme = namespace + 'scheme'
    graph = [{
        '@id': scheme, '@type': 'skos:ConceptScheme',
        'dcterms:title': {'@value': '민성 한의학 온톨로지 — 출처 기반 개념·관계', '@language': 'ko'},
        'dcterms:hasVersion': data['version'],
        'rdfs:seeAlso': {'@id': BASE + '/network/#ontology-data'},
        'skos:scopeNote': {'@value': '기존 본문에서 선별한 개념과 관계. rdf:Statement의 subject·predicate·object는 source와 scopeNote를 함께 읽는다. 문서 탐색 링크는 별도 knowledge-graph.json에 제공한다.', '@language': 'ko'},
    }]
    for key, label in sorted(TYPES.items()):
        graph.append({'@id': 'km:' + key, '@type': 'rdfs:Class',
                      'rdfs:label': {'@value': label, '@language': 'ko'},
                      'rdfs:subClassOf': {'@id': 'skos:Concept'}})
    for key, item in sorted(predicates.items()):
        graph.append({'@id': 'km:' + key, '@type': 'rdf:Property',
                      'rdfs:label': {'@value': item['label'], '@language': 'ko'},
                      'rdfs:comment': {'@value': item['definition'], '@language': 'ko'},
                      'rdfs:domain': {'@id': 'km:' + item['domain']},
                      'rdfs:range': {'@id': 'km:' + item['range']}})
    for key, label in [('evidenceLayer', '관계 근거 층위'), ('sourceLayer', '개념 출전 층위'),
                       ('formulationStatus', '명칭 언급·구성 확인 범위')]:
        graph.append({'@id': 'km:' + key, '@type': 'rdf:Property',
                      'rdfs:label': {'@value': label, '@language': 'ko'},
                      'rdfs:domain': {'@id': 'rdf:Statement' if key == 'evidenceLayer' else 'skos:Concept'},
                      'rdfs:range': {'@id': 'rdfs:Literal'}})
    for key, item in sorted(concepts.items()):
        node = {'@id': namespace + key, '@type': ['skos:Concept', 'km:' + item['type']],
                'skos:inScheme': {'@id': scheme},
                'skos:prefLabel': {'@value': item['label'], '@language': 'ko'},
                'skos:altLabel': item.get('aliases', []),
                'skos:definition': {'@value': item['definition'], '@language': 'ko'},
                'foaf:page': {'@id': source_url(item['page'], docs)}}
        if item.get('notation'):
            node['skos:notation'] = item['notation']
        if item.get('source_layer'):
            node['km:sourceLayer'] = {'@value': item['source_layer']}
        if item.get('formulation_status'):
            node['km:formulationStatus'] = {'@value': item['formulation_status']}
        graph.append(node)
    for field, label, kind in [
        ('coSymptomToAssess', '함께 문진할 증상', 'km:Symptom'),
        ('comparePattern', '비교할 변증', 'km:Pattern'),
        ('assessmentNote', '증후 조합과 감별 문맥', 'rdfs:Literal'),
        ('inferencePolicy', '조회·추론 적용 범위', 'rdfs:Literal'),
        ('contextEvidence', '동반 증후·감별의 근거 발췌', 'rdfs:Resource'),
    ]:
        graph.append({'@id': 'km:' + field, '@type': 'rdf:Property',
                      'rdfs:label': {'@value': label, '@language': 'ko'},
                      'rdfs:domain': {'@id': 'rdf:Statement'},
                      'rdfs:range': {'@id': kind}})
    graph.append({'@id': 'km:sasangAssessment', '@type': 'rdf:Property',
                  'rdfs:label': {'@value': '사상의학 소증·현증 평가 문맥', '@language': 'ko'},
                  'rdfs:domain': {'@id': 'rdf:Statement'},
                  'rdfs:range': {'@id': 'rdf:JSON'}})
    graph.append({'@id': 'km:sourceLocator', '@type': 'rdf:Property',
                  'rdfs:label': {'@value': '근거 발췌의 소스 버전·글자 위치', '@language': 'ko'},
                  'rdfs:domain': {'@id': 'rdf:Statement'},
                  'rdfs:range': {'@id': 'rdf:JSON'}})
    locators = {}
    for item in sorted(data['statements'], key=lambda row: row['id']):
        node = {'@id': namespace + 'statement-' + item['id'], '@type': 'rdf:Statement',
                      'rdf:subject': {'@id': namespace + item['subject']},
                      'rdf:predicate': {'@id': 'km:' + item['predicate']},
                      'rdf:object': {'@id': namespace + item['object']},
                      'dcterms:source': {'@id': source_url(item['source'], docs)},
                      'dcterms:description': {'@value': item['quote']},
                      'skos:scopeNote': {'@value': item['scope'], '@language': 'ko'}}
        locator_key = (item['source'], item['quote'])
        if locator_key not in locators:
            locators[locator_key] = source_locator(*locator_key, docs)
        node['km:sourceLocator'] = {'@value': locators[locator_key], '@type': '@json'}
        if item.get('evidence_layer'):
            node['km:evidenceLayer'] = {'@value': item['evidence_layer']}
        if item.get('symptom_context'):
            context = item['symptom_context']
            for field, (prop, _) in SYMPTOM_FIELDS.items():
                node['km:' + prop] = [{'@id': namespace + key} for key in context[field]]
            node['km:assessmentNote'] = {'@value': context['assessment_note'], '@language': 'ko'}
            node['km:inferencePolicy'] = {'@value': context['inference_policy']}
            node['km:contextEvidence'] = [
                {'dcterms:source': {'@id': source_url(p['source'], docs)},
                 'dcterms:description': {'@value': p['quote']}}
                for p in context['supporting_passages']]
        if item.get('sasang_context'):
            node['km:sasangAssessment'] = {'@value': export_context(item['sasang_context'], docs),
                                           '@type': '@json'}
        graph.append(node)
    return {'@context': {
        'km': namespace, 'skos': 'http://www.w3.org/2004/02/skos/core#',
        'rdf': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
        'rdfs': 'http://www.w3.org/2000/01/rdf-schema#',
        'dcterms': 'http://purl.org/dc/terms/', 'foaf': 'http://xmlns.com/foaf/0.1/',
    }, '@graph': graph}, {
        'concept_count': len(concepts), 'statement_count': len(seen),
        'predicate_count': len(predicates), 'source_version': data['version'],
    }


def page_projections(payload: dict) -> dict[str, dict]:
    """Project only curated concepts, incident statements and source-page context.

    Keep global IDs and all qualifications. Neighbor concepts are included to
    resolve statement endpoints; concept_ids identifies only this page's own
    concepts. Ordinary document links and shared labels never create membership.
    """
    from collections import defaultdict

    def page_url(url):
        return url.split('#', 1)[0]

    nodes = {node['@id']: node for node in payload['@graph']}
    concepts = {key: node for key, node in nodes.items()
                if isinstance(node.get('@type'), list) and 'skos:Concept' in node['@type']}
    own = defaultdict(set)
    statements = defaultdict(set)
    for key, node in concepts.items():
        own[page_url(node['foaf:page']['@id'])].add(key)
    for key, node in nodes.items():
        if node.get('@type') != 'rdf:Statement':
            continue
        subject, target = node['rdf:subject']['@id'], node['rdf:object']['@id']
        pages = {page_url(concepts[subject]['foaf:page']['@id']),
                 page_url(concepts[target]['foaf:page']['@id']),
                 page_url(node['dcterms:source']['@id'])}
        for url in pages:
            statements[url].add(key)
    vocabulary = {key for key, node in nodes.items()
                  if node.get('@type') in ('rdfs:Class', 'rdf:Property', 'skos:ConceptScheme')}
    result = {}
    for url in sorted(own.keys() | statements.keys()):
        selected = set(own[url]) | statements[url] | vocabulary
        for key in statements[url]:
            selected.update((nodes[key]['rdf:subject']['@id'], nodes[key]['rdf:object']['@id']))
            for prop, _ in SYMPTOM_FIELDS.values():
                selected.update(ref['@id'] for ref in nodes[key].get('km:' + prop, []))
            if 'km:sasangAssessment' in nodes[key]:
                context = nodes[key]['km:sasangAssessment']['@value']
                selected.update(RESOURCE + '#' + ref for ref in context_concepts(context))
                selected.update(ref['@id'] for ref in nodes.values()
                    if ref.get('rdf:predicate', {}).get('@id') == 'km:learningGroupOfConstitution'
                    and ref['rdf:subject']['@id'] in {RESOURCE + '#' + g for g in context['learning_groups']})
                for field in ('location_statement', 'course_statement'):
                    ref = RESOURCE + '#statement-' + context[field]
                    selected.add(ref)
                    selected.update(nodes[ref][prop]['@id'] for prop in ('rdf:subject', 'rdf:object'))
        result[url] = {
            'concept_ids': sorted(own[url]),
            'statement_ids': sorted(statements[url]),
            'payload': {'@context': payload['@context'],
                        '@graph': [nodes[key] for key in sorted(selected)]},
        }
    return result


def symptom_context_routes(payload: dict, concept_id: str) -> list[dict]:
    """Look up qualified records in either direction, without patient matching.

    Accept an exact global ID or local concept ID, never a symptom list or a
    score. Formula records come from the inverse Formula -> Pattern relation;
    treatment principles and herbs retain their own independent statements.
    This is documentary retrieval, not a newly asserted therapeutic chain.
    """
    key = concept_id if concept_id.startswith(RESOURCE + '#') else RESOURCE + '#' + concept_id
    nodes = {node['@id']: node for node in payload['@graph']}
    if key not in nodes or not set(nodes[key].get('@type', [])).intersection(
            {'km:Symptom', 'km:Pattern'}):
        return []
    records = [node for node in payload['@graph'] if node.get('@type') == 'rdf:Statement']

    def select(predicate, subject=None, target=None):
        return sorted((r for r in records if r['rdf:predicate']['@id'] == 'km:' + predicate
                       and (subject is None or r['rdf:subject']['@id'] == subject)
                       and (target is None or r['rdf:object']['@id'] == target)),
                      key=lambda r: r['@id'])

    result = []
    for context in select('hasSymptomContext'):
        pattern, symptom = context['rdf:subject']['@id'], context['rdf:object']['@id']
        if key not in (pattern, symptom):
            continue
        if context.get('km:inferencePolicy', {}).get('@value') != 'context-only':
            raise ValueError('Unqualified symptom context lookup')
        formulas = []
        for record in select('hasTraditionalPatternContext', target=pattern):
            formula = record['rdf:subject']['@id']
            formulas.append({'context': record, 'formula': nodes[formula],
                             'ingredients': select('containsHerb', subject=formula)})
        result.append({'context': context, 'pattern': nodes[pattern], 'symptom': nodes[symptom],
                       'treatment_contexts': select('hasTraditionalTreatmentPrinciple', subject=pattern),
                       'formula_contexts': formulas})
    return result
