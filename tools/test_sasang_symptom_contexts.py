"""Four-constitution retrieval and fail-closed qualification contracts."""
from copy import deepcopy
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from sasang_symptom_contexts import (validate_sasang_assessments,
    sasang_assessment_routes, build_sasang_assessment_explorer, context_concepts)


class SasangAssessmentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))

    def test_all_four_constitutions_retain_ordinary_current_and_differential(self):
        for cid in ('soeumin', 'soyangin', 'taeeumin', 'taeyangin'):
            rows = sasang_assessment_routes(self.payload, 'sasang-' + cid)
            self.assertTrue(rows, cid)
            for row in rows:
                c = row['assessment']
                self.assertNotEqual(c['ordinary']['note'], c['current']['note'])
                self.assertTrue(c['ordinary']['domains'])
                self.assertTrue(c['current']['features'])
                for field in ('ordinary', 'current', 'severity', 'differential', 'reassessment'):
                    self.assertTrue(c[field]['source'].startswith('https://wiki.minseong.co.kr/'))
                    self.assertIn('#', c[field]['source'])
                    self.assertTrue(c[field]['quote'])
                for field in ('location_statement', 'course_statement'):
                    self.assertEqual(row['classifications'][field]['km:evidenceLayer']['@value'], 'clinical-guideline')
                self.assertNotIn('formula_contexts', row)
                self.assertNotIn('score', row)

    def test_learning_groups_stay_distinct_from_cpg_patterns(self):
        exported = build_sasang_assessment_explorer(self.payload)
        groups = {c['id'] for c in self.data['concepts'] if c['type'] == 'SasangLearningGroup'}
        self.assertEqual(len(groups), 26)
        used = {g for r in exported['contexts'] for g in r['assessment']['learning_groups']}
        self.assertEqual(groups - used, {'sasang-group-soyangin-11-6'})
        self.assertEqual(len(exported['contexts']), 15)
        for row in exported['contexts']:
            self.assertIn('km:Pattern', row['pattern']['@type'])
            self.assertTrue(all('km:SasangLearningGroup' in g['@type'] for g in row['learning_groups']))

    def test_thirst_diarrhea_and_sweat_queries_preserve_comparison(self):
        rows = sasang_assessment_routes(self.payload, 'sasang-soeumin-soeumbyeong')
        own = next(r for r in rows if r['pattern']['@id'].endswith('#sasang-soeumin-soeumbyeong'))
        self.assertIn('sasang-soeumin-taeeumbyeong', own['assessment']['differential']['patterns'])
        self.assertIn('구중', own['assessment']['differential']['note'])
        heat = sasang_assessment_routes(self.payload, 'sasang-soyangin-mangeum-heat')
        own = next(r for r in heat if r['pattern']['@id'].endswith('#sasang-soyangin-mangeum-heat'))
        self.assertIn('sasang-soyangin-mangeum-cold', own['assessment']['differential']['patterns'])
        self.assertIn('설사', own['assessment']['current']['features'])
        taeyang = sasang_assessment_routes(self.payload, 'sasang-taeyangin')
        self.assertEqual({r['pattern']['@id'].split('#')[-1] for r in taeyang},
                         {'sasang-taeyangin-haeyeok', 'sasang-taeyangin-yeolgeok'})
        self.assertTrue(all('험증' in r['assessment']['severity']['quote'] and
                            '위증' in r['assessment']['severity']['quote'] for r in taeyang))

    def test_projection_keeps_classification_and_qualifier_references(self):
        for projection in page_projections(self.payload).values():
            nodes = {n['@id']: n for n in projection['payload']['@graph']}
            for node in nodes.values():
                if 'km:sasangAssessment' not in node:
                    continue
                c = node['km:sasangAssessment']['@value']
                for key in context_concepts(c):
                    self.assertIn(RESOURCE + '#' + key, nodes)
                for field in ('location_statement', 'course_statement'):
                    self.assertIn(RESOURCE + '#statement-' + c[field], nodes)
                self.assertNotIn('km:hasSasangAssessmentContext', node)

    def test_missing_unknown_and_inference_fields_fail_closed(self):
        mutations = [
            lambda r: r.pop('sasang_context'),
            lambda r: r['sasang_context'].update(inference_policy='diagnose'),
            lambda r: r['sasang_context'].update(minimum_matches=2),
            lambda r: r['sasang_context'].update(constitution='sasang-taeyangin'),
            lambda r: r['sasang_context'].update(learning_groups=['sasang-group-taeyangin-12-1']),
            lambda r: r['sasang_context']['ordinary'].update(domains=['symptom-insomnia']),
            lambda r: r['sasang_context']['current'].update(features=['invented finding']),
            lambda r: r['sasang_context']['differential'].update(patterns=['sasang-taeyangin-haeyeok']),
            lambda r: r['sasang_context'].update(course_statement='missing-record'),
            lambda r: r['sasang_context'].update(location_statement=next(s['id'] for s in self.data['statements']
                 if s['subject'] == 'sasang-taeyangin-oegam-yocheok' and s['predicate'] == 'hasSasangLocation')),
            lambda r: r['sasang_context']['severity'].update(quote='unverified'),
            lambda r: r['sasang_context']['reassessment'].update(source='sasang-original-symptoms/index.md'),
        ]
        for mutate in mutations:
            data = deepcopy(self.data)
            record = next(r for r in data['statements'] if r['predicate'] == 'hasSasangAssessmentContext')
            mutate(record)
            with self.subTest(mutation=mutate), self.assertRaises(ValueError):
                validate_sasang_assessments(data, self.concepts, Path('docs'))

    def test_differential_excerpts_include_the_actual_comparison_conditions(self):
        records = {r['subject']: r['sasang_context']['differential']
                   for r in self.data['statements'] if 'sasang_context' in r}
        for key in ('sasang-soeumin-ulgwang', 'sasang-soeumin-mangyang'):
            self.assertIn('무한', records[key]['quote'])
            self.assertIn('자한', records[key]['quote'])
        for key in ('sasang-taeeumin-wiwan-han', 'sasang-taeeumin-wiwan-han-pyejo',
                    'sasang-taeeumin-gan-yeol', 'sasang-taeeumin-gan-yeol-pyejo'):
            self.assertIn('갈증', records[key]['quote'])
            self.assertIn('설사', records[key]['quote'])

    def test_general_symptoms_and_patient_matching_are_separate(self):
        self.assertEqual(len([r for r in self.data['statements'] if r['predicate'] == 'hasSymptomContext']), 52)
        for query in ('잠이 안 와요', 'symptom-insomnia', ['설사', '갈증'], None, 'unknown'):
            self.assertEqual(sasang_assessment_routes(self.payload, query), [])


if __name__ == '__main__':
    unittest.main()
