"""Source identities and reverse lookup for the four-herb completion."""
from pathlib import Path
import json
import unittest
from ontology import build_ontology
from ontology_views import herb_formula_table


class FourHerbSources(unittest.TestCase):
    def test_existing_ids_and_qualified_quotes_survive_page_promotion(self):
        data = json.loads(Path('data/ontology.json').read_text())
        concepts = {c['id']: c for c in data['concepts']}
        payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        for key, slug in [('areca-seed-source-name', 'areca-seed'),
                          ('psoralea-fruit-source-name', 'psoralea-fruit'),
                          ('trichosanthes-seed', 'trichosanthes-seed')]:
            page = f'herbs/{slug}.md'
            self.assertEqual(concepts[key]['page'], page)
            # Building validates every source anchor and exact visible quote.
            self.assertIn('원문·구성 확인', herb_formula_table(payload, page))
        fenxin = [s for s in data['statements'] if s['object'] == 'areca-seed-source-name']
        self.assertTrue(any('五分' in s['quote'] for s in fenxin))
        self.assertTrue(any('1.875 g' in s['quote'] for s in fenxin))

    def test_jinlida_composition_has_no_single_herb_efficacy_inference(self):
        data = json.loads(Path('data/ontology.json').read_text())
        records = [s for s in data['statements'] if s['object'] == 'epimedium-herb']
        self.assertEqual(len(records), 1)
        record = records[0]
        self.assertEqual(record['predicate'], 'containsHerb')
        self.assertEqual(record['source'], 'formulas/jinlida.md#composition')
        self.assertIn('17종', record['scope'])
        self.assertIn('단독 효능으로 추론하지 않음', record['scope'])
        self.assertIn(record['quote'], Path('docs/formulas/jinlida.md').read_text())
        payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        self.assertIn('진리다', herb_formula_table(payload, 'herbs/epimedium-herb.md'))
