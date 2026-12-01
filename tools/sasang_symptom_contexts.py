"""Source-qualified Sasang assessment retrieval, separate from general symptoms.

The object is an assessment domain, not a symptom-to-diagnosis rule. Ordinary
and current observations retain separate passages. Classification references
point to independently qualified statements, including their source layers.
"""
from copy import deepcopy

PREDICATE = 'hasSasangAssessmentContext'
FIELDS = {'constitution', 'learning_groups', 'ordinary', 'current',
          'location_statement', 'course_statement', 'severity', 'differential',
          'reassessment', 'inference_policy'}


def context_concepts(context):
    return {context['constitution'], *context['learning_groups'],
            *context['ordinary']['domains'], *context['differential']['patterns']}


def validate_sasang_assessments(data, concepts, docs):
    from ontology import source_excerpt

    records = {r['id']: r for r in data['statements']}
    members = {r['subject']: r['object'] for r in records.values()
               if r['predicate'] in ('patternOfConstitution', 'learningGroupOfConstitution')}
    parents = {}
    for r in records.values():
        if r['predicate'] == 'isSubpatternOf':
            parents.setdefault(r['subject'], set()).add(r['object'])

    def ancestors(key):
        found, pending = {key}, [key]
        while pending:
            for parent in parents.get(pending.pop(), ()):
                if parent not in found:
                    found.add(parent)
                    pending.append(parent)
        return found

    def refs(values, kind):
        if (not isinstance(values, list) or not values
                or any(not isinstance(v, str) for v in values)
                or len(set(values)) != len(values)
                or any(v not in concepts or concepts[v]['type'] != kind for v in values)):
            raise ValueError('Invalid Sasang assessment references: ' + kind)

    def passage(value, extra=()):
        if (not isinstance(value, dict) or set(value) != {'note', 'source', 'quote', *extra}
                or not isinstance(value['note'], str) or not value['note'].strip()
                or not isinstance(value['source'], str) or '#' not in value['source']):
            raise ValueError('Missing/invalid Sasang assessment passage')
        source_excerpt(value['source'], value['quote'], docs)

    for key, pred in data['predicates'].items():
        if key == PREDICATE and (pred['domain'], pred['range']) != ('Pattern', 'SasangAssessmentDomain'):
            raise ValueError('Invalid Sasang assessment domain/range')
    for r in records.values():
        if r['predicate'] != PREDICATE:
            if 'sasang_context' in r:
                raise ValueError('Misplaced Sasang assessment: ' + r['id'])
            continue
        c = r.get('sasang_context')
        if (not isinstance(c, dict) or set(c) != FIELDS
                or c['inference_policy'] != 'context-only'
                or r.get('evidence_layer') != 'editorial-classification'):
            raise ValueError('Missing/invalid Sasang assessment: ' + r['id'])
        cid = c['constitution']
        if not isinstance(cid, str) or members.get(r['subject']) != cid:
            raise ValueError('Wrong Sasang assessment constitution: ' + r['id'])
        refs(c['learning_groups'], 'SasangLearningGroup')
        if any(members.get(g) != cid for g in c['learning_groups']):
            raise ValueError('Cross-constitution learning group: ' + r['id'])
        passage(c['ordinary'], ('domains',))
        refs(c['ordinary']['domains'], 'SasangAssessmentDomain')
        if r['object'] not in c['ordinary']['domains']:
            raise ValueError('Assessment domain missing from ordinary context: ' + r['id'])
        allowed = {s['object'] for s in records.values()
                   if s['subject'] == cid and s['predicate'] == 'considersOrdinarySymptom'}
        if not set(c['ordinary']['domains']) <= allowed:
            raise ValueError('Uncurated ordinary domain: ' + r['id'])
        passage(c['current'], ('features',))
        features = c['current']['features']
        if (not isinstance(features, list) or not features
                or any(not isinstance(v, str) or not v.strip() or v not in c['current']['quote'] for v in features)
                or len(set(features)) != len(features)):
            raise ValueError('Unqualified current feature: ' + r['id'])
        if (r['source'], r['quote']) != (c['current']['source'], c['current']['quote']):
            raise ValueError('Current assessment source mismatch: ' + r['id'])
        for field, predicate in [('location_statement', 'hasSasangLocation'),
                                 ('course_statement', 'hasSasangCourse')]:
            ref = records.get(c[field]) if isinstance(c[field], str) else None
            if (not ref or ref['predicate'] != predicate
                    or ref['subject'] not in ancestors(r['subject'])
                    or members.get(ref['subject']) != cid):
                raise ValueError('Unqualified Sasang classification: ' + r['id'])
        for field in ('severity', 'reassessment'):
            passage(c[field])
        passage(c['differential'], ('patterns',))
        refs(c['differential']['patterns'], 'Pattern')
        if any(members.get(p) != cid or p == r['subject'] for p in c['differential']['patterns']):
            raise ValueError('Cross-constitution differential: ' + r['id'])


def export_context(context, docs):
    """Keep JSON qualifications lossless, making every passage URL actionable."""
    from ontology import source_url
    value = deepcopy(context)
    for field in ('ordinary', 'current', 'severity', 'differential', 'reassessment'):
        value[field]['source'] = source_url(value[field]['source'], docs)
    return value


def sasang_assessment_routes(payload, concept_id):
    """Exact concept lookup; no patient inputs, scores, formula traversal or inference."""
    from ontology import RESOURCE
    namespace = RESOURCE + '#'
    if not isinstance(concept_id, str):
        return []
    key = concept_id.removeprefix(namespace)
    nodes = {n['@id']: n for n in payload['@graph']}
    result = []
    for node in payload['@graph']:
        if node.get('rdf:predicate', {}).get('@id') != 'km:' + PREDICATE:
            continue
        c = node['km:sasangAssessment']['@value']
        ids = context_concepts(c) | {node['rdf:subject']['@id'].removeprefix(namespace),
                                    node['rdf:object']['@id'].removeprefix(namespace)}
        if key not in ids:
            continue
        if c['inference_policy'] != 'context-only':
            raise ValueError('Unqualified Sasang lookup')
        result.append({
            'statement': node, 'assessment': c,
            'pattern': nodes[node['rdf:subject']['@id']],
            'domain': nodes[node['rdf:object']['@id']],
            'constitution': nodes[namespace + c['constitution']],
            'learning_groups': [nodes[namespace + g] for g in c['learning_groups']],
            'learning_group_contexts': [r for r in nodes.values()
                if r.get('rdf:predicate', {}).get('@id') == 'km:learningGroupOfConstitution'
                and r['rdf:subject']['@id'] in {namespace + g for g in c['learning_groups']}],
            'classifications': {field: nodes[namespace + 'statement-' + c[field]]
                                for field in ('location_statement', 'course_statement')},
        })
    return sorted(result, key=lambda r: r['statement']['@id'])


def build_sasang_assessment_explorer(payload):
    from ontology import RESOURCE
    nodes = {n['@id']: n for n in payload['@graph']}
    rows = {r['statement']['@id']: r for n in nodes.values()
            if 'km:Constitution' in n.get('@type', [])
            for r in sasang_assessment_routes(payload, n['@id'])}
    return {'schema': 1, 'policy': 'context-only', 'namespace': RESOURCE + '#',
            'contexts': list(rows.values()),
            'concepts': {k: n for k, n in nodes.items()
                         if isinstance(n.get('@type'), list)
                         and any(t in n['@type'] for t in ('km:Pattern', 'km:Constitution',
                                 'km:SasangLearningGroup', 'km:SasangAssessmentDomain',
                                 'km:SasangPatternCategory'))}}
