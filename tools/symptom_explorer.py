"""Build document retrieval data; expressions identify complaints, never patterns."""
from ontology import symptom_context_routes

# Colloquial search expressions are navigation aliases, not ontology assertions.
EXPRESSIONS = {
    'symptom-dry-mouth': ['입이 말라', '입이 마르', '목이 말라', '목이 마르'],
    'symptom-heat-sensation': ['몸에 열감', '몸이 달아올라'],
    'symptom-night-sweats': ['자면서 땀이', '잘 때 땀이', '밤에 땀이'],
    'symptom-cold-sensation': ['몸이 차가워', '손발이 차가워', '추위를 많이 타'],
    'symptom-night-heat': ['밤에 열감', '밤에 몸이 뜨거', '밤이면 열이 나'],
    'symptom-belching': ['트림이 나', '트림이 자꾸', '트림을 자주'],
    'symptom-sour-regurgitation': ['신물이 올라', '신물이 나'],
    'symptom-insomnia': ['잠이 안 와', '잠이 안 오', '잠을 못 자', '잠들기 어려', '자다가 깨', '새벽에 깨'],
    'symptom-palpitation': ['두근거려', '두근거리', '두근거림', '가슴이 두근', '심장이 두근'],
    'symptom-fatigue': ['피곤해', '피곤하', '계속 지쳐', '쉽게 지쳐'],
    'symptom-poor-appetite': ['입맛이 없', '밥맛이 없', '식욕이 없', '식욕이 떨어', '입맛이 떨어'],
    'symptom-forgetfulness': ['자꾸 깜빡', '자주 깜빡', '기억이 잘 안 나'],
    'symptom-nausea': ['메스꺼워', '메스껍', '울렁거려', '토할 것 같', '토할 거 같'],
    'symptom-epigastric-fullness': ['명치가 답답', '명치가 그득', '명치가 꽉 찬'],
    'symptom-dizziness': ['어지러워', '어지럽'],
    'symptom-agitation': ['마음이 들뜨고 가라앉지 않', '안절부절못'],
    'symptom-globus': ['목에 뭔가 걸린 느낌', '목에 뭐가 걸린 느낌', '목에 이물감'],
    'symptom-chest-oppression': ['가슴이 답답', '가슴이 꽉 막힌 느낌'],
    'symptom-sighing': ['한숨이 자주', '한숨을 자주'],
    'symptom-loose-stool': ['변이 무르', '변이 묽', '묽은 변'],
    'symptom-anxiety': ['불안해', '불안하', '불안감'],
    'symptom-easily-startled': ['쉽게 놀라', '잘 놀라', '깜짝깜짝 놀라'],
}


def build_symptom_explorer(payload):
    nodes = {n['@id']: n for n in payload['@graph']}
    symptoms = sorted((n for n in nodes.values() if 'km:Symptom' in n.get('@type', [])),
                      key=lambda n: n['@id'])
    if {n['@id'].split('#')[-1] for n in symptoms} != set(EXPRESSIONS):
        raise ValueError('Every symptom needs reviewed search expressions')
    routes, concepts = {}, {}
    for symptom in symptoms:
        key = symptom['@id'].split('#')[-1]
        rows = symptom_context_routes(payload, key)
        if not rows:
            raise ValueError('Missing symptom context: ' + key)
        routes[key] = rows
        for row in rows:
            refs = [row['pattern'], row['symptom']]
            context = row['context']
            for prop in ('km:coSymptomToAssess', 'km:comparePattern'):
                refs.extend(nodes[r['@id']] for r in context[prop])
            refs.extend(nodes[r['rdf:object']['@id']] for r in row['treatment_contexts'])
            for formula in row['formula_contexts']:
                refs.append(formula['formula'])
                refs.extend(nodes[r['rdf:object']['@id']] for r in formula['ingredients'])
            for node in refs:
                concepts[node['@id']] = node
    return {
        'schema': 1, 'policy': 'context-only',
        'symptoms': [{
            'id': n['@id'].split('#')[-1], 'label': n['skos:prefLabel']['@value'],
            'aliases': n.get('skos:altLabel', []),
            'expressions': EXPRESSIONS[n['@id'].split('#')[-1]],
            'url': n['foaf:page']['@id'], 'definition': n['skos:definition']['@value'],
        } for n in symptoms],
        'concepts': concepts, 'routes': routes,
    }
