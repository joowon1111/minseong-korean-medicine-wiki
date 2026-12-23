"""Source-qualified parent formulas, modern extracts, and reverse lookup."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology
from ontology_views import herb_formula_table


class SuppurationFormulas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))

    def rows(self, ident, predicate='containsHerb'):
        return [s for s in self.data['statements']
                if s['subject'] == ident and s['predicate'] == predicate]

    def test_classical_parent_formulas_and_units(self):
        san = self.rows('painong-san-jinkui')
        tang = self.rows('painong-tang-jinkui')
        self.assertEqual({r['object'] for r in san},
                         {'citrus-immature', 'shaoyao-source-name', 'platycodon'})
        self.assertEqual({r['object'] for r in tang},
                         {'licorice', 'platycodon', 'fresh-ginger', 'jujube-fruit'})
        self.assertTrue(all('후대 문헌' in r['scope'] and '계자황' in r['scope']
                            for r in san))
        self.assertEqual({r['object'] for r in self.rows('jinkui-18-006', 'recordsFormula')},
                         {'painong-san-jinkui', 'painong-tang-jinkui'})
        self.assertEqual({r['object'] for r in self.rows('baenongsan-geup-tang-combination',
                                                        'describesCombinationWith')},
                         {'painong-san-jinkui', 'painong-tang-jinkui'})

    def test_two_modern_product_formulations_remain_distinct(self):
        kr = self.rows('baenongsan-geup-tang-mfds-200804947')
        jp = self.rows('baenongsan-geup-tang-tj122')
        common = {'platycodon', 'shaoyao-source-name', 'licorice',
                  'jujube-fruit', 'citrus-immature'}
        self.assertEqual({r['object'] for r in kr}, common | {'dried-ginger'})
        self.assertEqual({r['object'] for r in jp}, common | {'ginger-jp-shokyo'})
        self.assertTrue(all('405mg' in r['scope'] for r in kr))
        self.assertTrue(all('4.5g' in r['scope'] for r in jp))

    def test_reverse_lookup_and_pattern_scope(self):
        rows = herb_formula_table(self.payload, 'herbs/platycodon.md')
        for label in ('배농산 — 금궤요략 3미 수록형', '배농탕 — 금궤요략 4미 수록형',
                      '배농산급탕 — 국내 품목 200804947', '배농산급탕 — 일본 TJ-122'):
            self.assertIn(label, rows)
        ctx = self.rows('baenongsan-geup-tang-combination', 'hasTraditionalPatternContext')
        self.assertEqual(len(ctx), 1)
        self.assertIn('농집은 진찰로 확인', ctx[0]['scope'])
