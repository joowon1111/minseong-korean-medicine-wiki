"""Fenxin practitioner questions preserve source names, adjuncts and context."""
from html import unescape
from pathlib import Path
import unittest

from ontology import BASE, RESOURCE, source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes, variant_comparisons
import test_ontology_food as food


class FenxinQuestions(unittest.TestCase):
    setUpClass = classmethod(food.FoodFormulaQuestions.setUpClass.__func__)
    records = food.FoodFormulaQuestions.records
    variants = ('fenxin-donguibogam-zhizhi', 'fenxin-bangyak-db')

    def test_eighteen_basic_herbs_and_three_decoction_materials_stay_separate(self):
        for fid in self.variants:
            records = self.records(fid)
            # The existing predicate stores the role in the qualified source/scope.
            basic = [r for r in records if ' 기본 18미의 약미.' in r['scope']]
            adjuncts = [r for r in records if ' 기본 18미 외 전탕 추가재료.' in r['scope']]
            self.assertEqual(len(basic), 18)
            self.assertEqual({r['object'] for r in adjuncts},
                             {'fresh-ginger', 'jujube-fruit', 'juncus-pith-source-name'})
            self.assertEqual(len(records), 21)
            for r in adjuncts:
                self.assertIn('decoction-adjuncts', r['source'])
            self.assertIn('三片', next(r for r in self.records(self.variants[0])
                                      if r['object'] == 'fresh-ginger')['quote'])
            self.assertIn('10경', next(r for r in self.records(self.variants[1])
                                     if r['object'] == 'juncus-pith-source-name')['quote'])

    def test_cinnamon_parts_and_ambiguous_jinpi_are_source_specific(self):
        early = {r['object']: r for r in self.records(self.variants[0])}
        db = {r['object']: r for r in self.records(self.variants[1])}
        self.assertEqual(early.keys() - db.keys(), {'cinnamon-twig', 'citrus-peel'})
        self.assertEqual(db.keys() - early.keys(),
                         {'cinnamon-bark', 'jinpi-bangyak-db-source-name'})
        self.assertIn('桂枝', early['cinnamon-twig']['quote'])
        self.assertIn('桂皮', db['cinnamon-bark']['quote'])
        self.assertIn('陳皮', early['citrus-peel']['quote'])
        self.assertIn('秦皮(DB 표기)', db['jinpi-bangyak-db-source-name']['quote'])
        ambiguous = self.concepts['jinpi-bangyak-db-source-name']
        self.assertIn('기원종을 확정하지 않', ambiguous['definition'])
        self.assertNotIn('citrus-peel', ambiguous['id'])
        comparison = unescape(variant_comparisons(self.payload))
        panel = next(p for p in comparison.split('<details class="ontology-variant-comparison">')
                     if '분심기음 — 동의보감 직지 인용형' in p.split('</summary>')[0])
        self.assertIn('분심기음 — 방약합편 DB 수록형', panel)
        self.assertIn('실제 차이를 확정하지 않는다', panel)
        self.assertIn('공통으로 등록된 본초 (19)', panel)

    def test_doses_and_processing_do_not_migrate_between_sources(self):
        early = {r['object']: r for r in self.records(self.variants[0])}
        db = {r['object']: r for r in self.records(self.variants[1])}
        self.assertIn('一錢二分', early['perilla-leaf']['quote'])
        self.assertIn('포제 미기재', early['perilla-leaf']['quote'])
        self.assertIn('4.5 g', db['perilla-leaf']['quote'])
        self.assertIn('굽는다', db['perilla-leaf']['quote'])
        self.assertIn('製', early['pinellia']['quote'])
        self.assertIn('포제 미기재', db['pinellia']['quote'])
        for r in early.values():
            self.assertNotIn('푼', r['quote'])
            self.assertIn('DB g 값', r['scope'])

    def test_every_ingredient_exports_exact_evidence_in_both_directions(self):
        for fid in self.variants:
            for r in self.records(fid):
                source_excerpt(r['source'], r['quote'], Path('docs'))
                for endpoint in ('subject', 'object'):
                    page = self.concepts[r[endpoint]]['page'].split('#')[0]
                    graph = self.pages[BASE + '/' + page[:-3] + '/']['payload']['@graph']
                    node = next(n for n in graph
                                if n['@id'] == RESOURCE + '#statement-' + r['id'])
                    self.assertEqual(node['dcterms:description']['@value'], r['quote'])
                    self.assertEqual(node['skos:scopeNote']['@value'], r['scope'])
                herb_page = self.concepts[r['object']]['page'].split('#')[0]
                # Unresolved source names stay in their formula source section.
                if not herb_page.startswith('herbs/'):
                    self.assertEqual(herb_page, 'formulas/fenxin-qiyin.md')
                    continue
                self.assertIn('<!-- MINSEONG_ONTOLOGY_HERB_FORMULAS -->',
                              (Path('docs') / herb_page).read_text())
                rendered = unescape(herb_formula_table(self.payload, herb_page))
                self.assertIn(self.concepts[fid]['label'], rendered)
                self.assertIn(r['scope'], rendered)
        # The DB's unresolved spelling must not leak into the citrus peel lookup.
        chenpi = unescape(herb_formula_table(self.payload, 'herbs/citrus-peel.md'))
        self.assertIn('분심기음 — 동의보감 직지 인용형', chenpi)
        self.assertNotIn('분심기음 — 방약합편 DB 수록형', chenpi)

    def test_fenxin_banxia_liuyu_and_yueju_keep_distinct_pattern_routes(self):
        expected = {
            'fenxin-donguibogam-zhizhi': ('seven-emotion-qi-stagnation-phlegm-water',
                                        'clear-soothe-free-urination-defecation'),
            'fenxin-bangyak-db': ('seven-emotion-qi-stagnation-phlegm-water',
                                 'clear-soothe-free-urination-defecation'),
            'banxia-houpo-jinkui': ('phlegm-qi-binding',
                                   'move-qi-dissipate-binding-transform-phlegm'),
            'liuyu-yixuerumen': ('six-stagnations', 'move-qi-release-stagnation'),
            'liuyu-donguibogam-uigam': ('six-stagnations', 'move-qi-release-stagnation'),
            'yueju-yifang': ('six-stagnations', 'move-qi-release-stagnation'),
        }
        rendered = unescape(pattern_treatment_routes(self.payload))
        for fid, (pattern, treatment) in expected.items():
            contexts = self.records(fid, 'hasTraditionalPatternContext')
            self.assertEqual([r['object'] for r in contexts], [pattern])
            principles = self.records(pattern, 'hasTraditionalTreatmentPrinciple')
            self.assertEqual([r['object'] for r in principles], [treatment])
            row = next(l for l in rendered.splitlines() if self.concepts[fid]['label'] in l)
            for r in contexts + principles:
                self.assertIn(r['quote'], row)
                self.assertIn(r['scope'], row)
                source_excerpt(r['source'], r['quote'], Path('docs'))


if __name__ == '__main__':
    unittest.main()
