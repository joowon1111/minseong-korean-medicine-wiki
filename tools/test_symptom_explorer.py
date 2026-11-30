"""The interactive view preserves the exact qualified retrieval records."""
from copy import deepcopy
import json
from pathlib import Path
import unittest

from ontology import build_ontology, symptom_context_routes
from symptom_explorer import build_symptom_explorer


class SymptomExplorerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.view = build_symptom_explorer(cls.payload)

    def test_every_symptom_and_qualified_route_is_preserved(self):
        symptoms = [n for n in self.payload['@graph'] if 'km:Symptom' in n.get('@type', [])]
        self.assertEqual(len(symptoms), 19)
        self.assertEqual(len(self.view['routes']), len(symptoms))
        self.assertEqual(sum(map(len, self.view['routes'].values())), 36)
        for symptom in self.view['symptoms']:
            self.assertEqual(self.view['routes'][symptom['id']], symptom_context_routes(self.payload, symptom['id']))
            self.assertTrue(symptom['expressions'])
            self.assertTrue(symptom['url'])
            self.assertTrue(symptom['definition'])
        nodes = {n['@id']: n for n in self.payload['@graph']}
        for key, node in self.view['concepts'].items():
            self.assertEqual(node, nodes[key])

    def test_no_unreviewed_symptom_or_missing_route_can_be_published(self):
        data = deepcopy(self.payload)
        symptom = next(n for n in data['@graph'] if 'km:Symptom' in n.get('@type', []))
        symptom['@id'] += '-new'
        with self.assertRaises(ValueError):
            build_symptom_explorer(data)
        data = deepcopy(self.payload)
        data['@graph'] = [n for n in data['@graph'] if not (n.get('rdf:predicate', {}).get('@id') == 'km:hasSymptomContext' and n['rdf:object']['@id'].endswith('#symptom-anxiety'))]
        with self.assertRaises(ValueError):
            build_symptom_explorer(data)

    def test_view_data_contains_no_scores_diagnoses_or_progress_counts(self):
        self.assertEqual(set(self.view), {'schema', 'policy', 'symptoms', 'concepts', 'routes'})
        self.assertEqual(self.view['policy'], 'context-only')
        serialized = json.dumps(self.view)
        for term in ('minimum_matches', 'diagnosis_score', 'registration_count'):
            self.assertNotIn(term, serialized)


if __name__ == '__main__':
    unittest.main()
