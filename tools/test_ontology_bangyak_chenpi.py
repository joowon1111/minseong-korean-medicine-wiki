"""Original-edition queries cannot inherit a DB's same-name herb mapping."""
import json
from html import unescape
from pathlib import Path
import unittest
from ontology import BASE, RESOURCE, build_ontology, page_projections, source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes

class BangyakChenpiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.pages = page_projections(cls.payload)

    def records(self, fid, predicate='containsHerb'):
        return [s for s in self.data['statements']
                if s['subject'] == fid and s['predicate'] == predicate]

    def test_both_original_variants_retrieve_chenpi_with_their_own_doses(self):
        for fid, dose in [('fenxin-bangyak-1884', '五分'),
                          ('liuyu-bangyak-1884', '一錢')]:
            records = self.records(fid)
            chenpi = next(s for s in records if s['object'] == 'citrus-peel')
            self.assertIn('陳皮', chenpi['quote'])
            self.assertIn(dose, chenpi['quote'])
            self.assertNotIn('秦皮', chenpi['quote'])
            self.assertIn('#bangyak-1884-original', chenpi['source'])
            self.assertIn('교감본문', chenpi['scope'])
            self.assertNotIn('jinpi-bangyak-db-source-name',
                             {s['object'] for s in records})

    def test_raw_db_error_is_preserved_without_asserting_an_ingredient(self):
        self.assertNotIn('jinpi-bangyak-db-source-name', self.concepts)
        audit = json.loads(Path('reports/ontology-chenpi-source-audit-20261129.json').read_text())
        self.assertEqual(audit['raw_records']['concept']['id'],
                         'jinpi-bangyak-db-source-name')
        self.assertEqual(audit['raw_records']['statements'][0]['object'],
                         'jinpi-bangyak-db-source-name')
        self.assertEqual(audit['sources']['fenxin']['incorrect_medicine_id'], 'M0003563')
        self.assertEqual(len(self.records('fenxin-bangyak-db')), 20)
        self.assertNotIn('citrus-peel',
                         {s['object'] for s in self.records('fenxin-bangyak-db')})

    def test_basic_members_and_boiling_materials_remain_distinct(self):
        fenxin = self.records('fenxin-bangyak-1884')
        self.assertEqual(len(fenxin), 21)
        self.assertEqual(sum(' 기본 18미의 약미.' in s['scope'] for s in fenxin), 18)
        adjuncts = [s for s in fenxin if ' 기본 18미 외 전탕 추가재료.' in s['scope']]
        self.assertEqual({s['object'] for s in adjuncts},
                         {'fresh-ginger', 'jujube-fruit', 'juncus-pith-source-name'})
        self.assertEqual(len(self.records('liuyu-bangyak-1884')), 13)

    def test_original_processing_is_not_backfilled_from_db_or_donguibogam(self):
        records = {s['object']: s for s in self.records('fenxin-bangyak-1884')}
        self.assertIn('桂皮', records['cinnamon-bark']['quote'])
        self.assertNotIn('cinnamon-twig', records)
        self.assertIn('포제 미기재', records['perilla-leaf']['quote'])
        self.assertNotIn('굽는다', records['perilla-leaf']['quote'])
        self.assertIn('포제 미기재', records['pinellia']['quote'])
        self.assertNotIn('製', records['pinellia']['quote'])
        self.assertIn('炙', records['licorice']['quote'])

    def test_liuyu_two_ginger_slices_are_not_overwritten_by_editorial_three(self):
        ginger = next(s for s in self.records('liuyu-bangyak-1884')
                      if s['object'] == 'fresh-ginger')
        self.assertIn('二片·전탕 추가재료', ginger['quote'])
        self.assertIn('교감 주석의 三片', ginger['quote'])
        self.assertIn('薑二片', ginger['scope'])
        self.assertIn('신정본', ginger['scope'])
        dongui = next(s for s in self.records('liuyu-donguibogam-uigam')
                      if s['object'] == 'fresh-ginger')
        self.assertIn('三片·전탕 추가재료', dongui['quote'])

    def test_all_added_statements_have_exact_bidirectional_public_evidence(self):
        for fid in ['fenxin-bangyak-1884', 'liuyu-bangyak-1884']:
            for s in self.records(fid):
                source_excerpt(s['source'], s['quote'], Path('docs'))
                for endpoint in ['subject', 'object']:
                    page = self.concepts[s[endpoint]]['page'].split('#')[0]
                    graph = self.pages[BASE + '/' + page[:-3] + '/']['payload']['@graph']
                    record = next(n for n in graph
                                  if n['@id'] == RESOURCE + '#statement-' + s['id'])
                    self.assertEqual(record['dcterms:description']['@value'], s['quote'])
                    self.assertEqual(record['skos:scopeNote']['@value'], s['scope'])
                self.assertNotIn('푼', s['quote'])

    def test_chenpi_reverse_lookup_includes_originals_without_raw_db_error(self):
        text = unescape(herb_formula_table(self.payload, 'herbs/citrus-peel.md'))
        self.assertIn('분심기음 — 방약합편 초간본 계통', text)
        self.assertIn('육울탕 — 방약합편 초간본 계통', text)
        self.assertNotIn('분심기음 — 방약합편 DB 수록형', text)
        self.assertNotIn('jinpi-bangyak-db-source-name', text)

    def test_pattern_routes_still_use_source_qualified_original_variants(self):
        text = unescape(pattern_treatment_routes(self.payload))
        for fid, pattern in [('fenxin-bangyak-1884',
                              'seven-emotion-qi-stagnation-phlegm-water'),
                             ('liuyu-bangyak-1884', 'six-stagnations')]:
            contexts = self.records(fid, 'hasTraditionalPatternContext')
            self.assertEqual([s['object'] for s in contexts], [pattern])
            self.assertIn(self.concepts[fid]['label'], text)
            source_excerpt(contexts[0]['source'], contexts[0]['quote'], Path('docs'))

if __name__ == '__main__':
    unittest.main()
