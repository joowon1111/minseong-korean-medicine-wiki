"""Four-deficiency questions preserve scope and visible assessment evidence."""
import json
from pathlib import Path
import unittest

from ontology import BASE, RESOURCE, build_ontology, page_projections, symptom_context_routes
from symptom_explorer import build_symptom_explorer


class DeficiencyAssessmentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.nodes = {n['@id']: n for n in cls.payload['@graph']}

    def test_fatigue_question_retains_differential_assessment_and_source(self):
        rows = symptom_context_routes(self.payload, 'symptom-fatigue')
        patterns = {r['pattern']['@id'].split('#')[-1]: r for r in rows}
        self.assertTrue({'qi-deficiency', 'blood-deficiency', 'yang-deficiency'} <= set(patterns))
        for pattern in ('qi-deficiency', 'blood-deficiency', 'yang-deficiency'):
            with self.subTest(pattern=pattern):
                context = patterns[pattern]['context']
                self.assertEqual(context['dcterms:source']['@id'],
                                 BASE + '/diagnostics/qi-blood-fluid-patterns/#four-deficiency-assessment')
                self.assertIn('병력·진찰·필요한 검사', context['km:assessmentNote']['@value'])
                self.assertTrue(context['km:coSymptomToAssess'])
                self.assertEqual(context['km:inferencePolicy']['@value'], 'context-only')
                self.assertTrue(context['km:contextEvidence'])
                self.assertTrue(context['km:comparePattern'])

    def test_dry_mouth_cold_and_night_sweats_keep_generic_and_kidney_scope_distinct(self):
        view = build_symptom_explorer(self.payload)
        for symptom, pattern in [('symptom-dry-mouth', 'yin-deficiency'),
                                 ('symptom-heat-sensation', 'yin-deficiency'),
                                 ('symptom-night-sweats', 'yin-deficiency'),
                                 ('symptom-cold-sensation', 'yang-deficiency')]:
            with self.subTest(symptom=symptom):
                rows = view['routes'][symptom]
                self.assertIn(RESOURCE + '#' + pattern, {r['pattern']['@id'] for r in rows})
                generic = [r for r in rows if r['pattern']['@id'] == RESOURCE + '#' + pattern]
                self.assertTrue(generic)
                if symptom == 'symptom-dry-mouth':
                    retained = [r for r in rows if r['pattern']['@id'] == RESOURCE + '#heart-kidney-yin-blood-deficiency']
                    self.assertEqual(len(retained), 1)
                    self.assertEqual([f['formula']['@id'] for f in retained[0]['formula_contexts']],
                                     [RESOURCE + '#tianwang-buxin-yifang'])
                # Generic symptom assessment must not inherit kidney-formula routes.
                self.assertTrue(all(not r['formula_contexts'] for r in generic))
                self.assertNotEqual(self.nodes[RESOURCE + '#' + pattern]['foaf:page'],
                                    self.nodes[RESOURCE + '#kidney-' + pattern]['foaf:page'])
                self.assertIn('장부별', self.nodes[RESOURCE + '#' + pattern]['skos:definition']['@value'])

    def test_projected_records_retain_all_comparison_and_symptom_references(self):
        pages = page_projections(self.payload)
        page = pages[BASE + '/diagnostics/qi-blood-fluid-patterns/']['payload']['@graph']
        nodes = {n['@id']: n for n in page}
        for node in page:
            if node.get('rdf:predicate', {}).get('@id') != 'km:hasSymptomContext':
                continue
            self.assertEqual(node, self.nodes[node['@id']])
            for field in ('km:coSymptomToAssess', 'km:comparePattern'):
                self.assertTrue(all(ref['@id'] in nodes for ref in node[field]))
        # This batch adds documentary contexts, not physiological equivalences.
        for pattern in ('qi-deficiency', 'blood-deficiency', 'yin-deficiency', 'yang-deficiency'):
            node = self.nodes[RESOURCE + '#' + pattern]
            self.assertNotIn('owl:sameAs', node)
            self.assertNotIn('owl:equivalentClass', node)
            self.assertTrue(symptom_context_routes(self.payload, pattern))


if __name__ == '__main__':
    unittest.main()
