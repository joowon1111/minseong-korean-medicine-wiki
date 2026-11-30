"""Clinical question retrieval retains qualifications and never diagnoses."""
from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest

from ontology import (RESOURCE, BASE, build_ontology, page_projections,
                      symptom_context_routes)


class SymptomContextTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.new = [r for r in cls.data['statements'] if r['predicate'] == 'hasSymptomContext']

    def modified(self, mutate):
        data = deepcopy(self.data)
        record = next(r for r in data['statements'] if r['predicate'] == 'hasSymptomContext')
        mutate(data, record)
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'ontology.json'
            source.write_text(json.dumps(data))
            return build_ontology(Path('docs'), source)

    def test_nausea_preserves_four_distinct_differentials(self):
        rows = symptom_context_routes(self.payload, 'symptom-nausea')
        self.assertEqual({r['pattern']['@id'].split('#')[-1] for r in rows}, {
            'gallbladder-stomach-disharmony', 'phlegm-qi-binding',
            'spleen-qi-deficiency-with-phlegm', 'food-stagnation'})
        for row in rows:
            context = row['context']
            for field in ('dcterms:source', 'dcterms:description', 'skos:scopeNote',
                          'km:coSymptomToAssess', 'km:comparePattern', 'km:assessmentNote',
                          'km:contextEvidence', 'km:inferencePolicy'):
                self.assertTrue(context[field])
            self.assertEqual(context['km:inferencePolicy']['@value'], 'context-only')

    def test_insomnia_is_contextual_retrieval_not_a_unique_prescription(self):
        rows = symptom_context_routes(self.payload, 'symptom-insomnia')
        self.assertEqual({r['pattern']['skos:prefLabel']['@value'] for r in rows},
                         {'심비양허', '담위불화', '심담허겁', '심신음혈부족', '간혈·음혈부족을 바탕으로 생긴 허번불면'})
        heart = next(r for r in rows if r['pattern']['skos:prefLabel']['@value'] == '심비양허')
        formulas = {r['formula']['@id'].split('#')[-1]: r for r in heart['formula_contexts']}
        self.assertIn('guibi-jisheng', formulas)
        self.assertIn('guibi-donguibogam', formulas)
        def herbs(key):
            return {r['rdf:object']['@id'].split('#')[-1] for r in formulas[key]['ingredients']}
        self.assertNotIn('angelica', herbs('guibi-jisheng'))
        self.assertIn('angelica', herbs('guibi-donguibogam'))
        self.assertTrue(heart['treatment_contexts'])
        for formula in formulas.values():
            for record in [formula['context']] + formula['ingredients']:
                self.assertTrue(record['dcterms:source'])
                self.assertTrue(record['dcterms:description'])
                self.assertTrue(record['skos:scopeNote'])

    def test_both_directions_return_identical_qualified_statement(self):
        for record in self.new:
            a = symptom_context_routes(self.payload, record['subject'])
            b = symptom_context_routes(self.payload, record['object'])
            key = RESOURCE + '#statement-' + record['id']
            self.assertEqual(next(r['context'] for r in a if r['context']['@id'] == key),
                             next(r['context'] for r in b if r['context']['@id'] == key))

    def test_projection_keeps_qualifier_references_resolvable(self):
        pages = page_projections(self.payload)
        for url in (BASE + '/conditions/nausea/', BASE + '/conditions/insomnia/',
                    BASE + '/pattern-treatment/phlegm-fluid/'):
            nodes = {n['@id']: n for n in pages[url]['payload']['@graph']}
            for node in nodes.values():
                if node.get('rdf:predicate', {}).get('@id') != 'km:hasSymptomContext':
                    continue
                for prop in ('km:coSymptomToAssess', 'km:comparePattern'):
                    self.assertTrue(all(ref['@id'] in nodes for ref in node[prop]))
                self.assertEqual(node, next(n for n in self.payload['@graph'] if n['@id'] == node['@id']))

    def test_symptoms_are_not_modern_diagnoses_or_sasang_domains(self):
        concepts = {c['id']: c for c in self.data['concepts']}
        self.assertEqual(concepts['symptom-anxiety']['type'], 'Symptom')
        self.assertNotIn('불안장애', concepts['symptom-anxiety']['aliases'])
        self.assertNotIn('만성피로증후군', concepts['symptom-fatigue']['aliases'])
        self.assertNotIn('기능성소화불량', concepts['symptom-epigastric-fullness']['aliases'])
        self.assertNotEqual(concepts['symptom-anxiety']['id'], 'symptom-agitation')
        constitutions = {r['subject'] for r in self.data['statements'] if r['predicate'] == 'patternOfConstitution'}
        self.assertFalse(constitutions.intersection(r['subject'] for r in self.new))
        self.assertEqual(symptom_context_routes(self.payload, 'symptom-anxiety')[0]['pattern']['@id'],
                         RESOURCE + '#heart-gallbladder-timidity')
        for key in ('불安', 'insomnia', 'unknown', 'ginseng', 'soeumin'):
            self.assertEqual(symptom_context_routes(self.payload, key), [])

    def test_export_has_no_bare_edges_transitivity_or_inferred_prescriptions(self):
        forbidden = {'owl:sameAs', 'owl:equivalentClass', 'owl:propertyChainAxiom'}
        for node in self.payload['@graph']:
            self.assertFalse(forbidden.intersection(node))
            self.assertNotIn('km:hasSymptomContext', node)
            if node.get('rdf:subject', {}).get('@id', '').startswith(RESOURCE + '#symptom-'):
                self.fail('Symptom must not become a diagnosis or prescription subject')
        self.assertEqual(len(self.new), 46)

    def test_missing_wrong_or_rule_like_qualifications_fail_closed(self):
        mutations = [
            lambda d, r: r.pop('symptom_context'),
            lambda d, r: r['symptom_context'].update(inference_policy='diagnose'),
            lambda d, r: r['symptom_context'].update(minimum_matches=2),
            lambda d, r: r['symptom_context'].update(co_symptoms_to_assess=[]),
            lambda d, r: r['symptom_context'].update(co_symptoms_to_assess=['ginseng']),
            lambda d, r: r['symptom_context'].update(co_symptoms_to_assess=['symptom-globus']),
            lambda d, r: r['symptom_context'].update(compare_patterns=['symptom-nausea']),
            lambda d, r: r['symptom_context'].update(assessment_note=''),
            lambda d, r: r['symptom_context'].update(supporting_passages=[]),
            lambda d, r: r['symptom_context']['supporting_passages'][0].update(quote='Unverified'),
            lambda d, r: r.update(evidence_layer='clinical-guideline'),
            lambda d, r: d['statements'].append(dict(r, id='wrong-subject', subject='symptom-nausea')),
        ]
        for mutation in mutations:
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                self.modified(mutation)

    def test_new_predicate_cannot_introduce_symptom_to_formula_shortcut(self):
        def mutate(data, record):
            data['predicates']['indicatesFormula'] = {
                'label': 'bad', 'definition': 'bad', 'domain': 'Symptom', 'range': 'Formula'}
        with self.assertRaisesRegex(ValueError, 'Unsupported symptom inference'):
            self.modified(mutate)

    def test_general_symptom_records_cannot_classify_sasang_patterns(self):
        def mutate(data, record):
            member = next(r for r in data['statements'] if r['predicate'] == 'patternOfConstitution')
            record['subject'] = member['subject']
            record['evidence_layer'] = member['evidence_layer']
        with self.assertRaises(ValueError):
            self.modified(mutate)
        def compare_sasang(data, record):
            member = next(r for r in data['statements'] if r['predicate'] == 'patternOfConstitution')
            record['symptom_context']['compare_patterns'] = [member['subject']]
        with self.assertRaises(ValueError):
            self.modified(compare_sasang)


if __name__ == '__main__':
    unittest.main()
