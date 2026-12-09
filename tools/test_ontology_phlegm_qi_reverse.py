"""Source-qualified phlegm/qi formula retrieval and ingredient membership."""
import json
from pathlib import Path
import unittest
from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table

Q = 'qingre-erchen-shenshi-fanwei-ten'
A = 'muxiang-shunqi-shenshi-abdominal-ten'
B = 'muxiang-shunqi-shenshi-swelling-seven'
C = 'qingyun-huatan-wanbing-twelve'

class PhlegmQiReverse(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.concepts = {c['id']: c for c in cls.data['concepts']}

    def rows(self, fid):
        return [r for r in self.data['statements'] if r['subject'] == fid and r['predicate'] == 'containsHerb']

    def test_qingre_ten_and_counted_additions_have_separate_scopes(self):
        rows = self.rows(Q)
        self.assertEqual(len(rows), 13)
        self.assertEqual(sum('기본 구성.' in r['scope'] for r in rows), 10)
        self.assertEqual({r['object'] for r in rows if '별기 추가재료.' in r['scope']}, {'fresh-ginger', 'jujube-fruit', 'mume-fruit'})
        self.assertIn('red-poria', {r['object'] for r in rows})
        self.assertNotIn('white-poria', {r['object'] for r in rows})

    def test_abdominal_ten_has_no_invented_dose_and_distinct_seven(self):
        a, b = self.rows(A), self.rows(B)
        self.assertEqual(len(a), 10)
        self.assertEqual(len(b), 7)
        self.assertTrue(all('개별 약량·등분·복용량 미기재' in r['scope'] for r in a))
        self.assertTrue(all('매회 二錢' in r['scope'] for r in b))
        self.assertEqual({r['object'] for r in a} & {r['object'] for r in b}, {'aucklandia', 'licorice', 'amomum'})
        self.assertIn('炙甘草', next(r['scope'] for r in b if r['object'] == 'licorice'))

    def test_kouren_retains_original_name_instead_of_assuming_white_cardamom(self):
        ids = {r['object'] for r in self.rows(B)}
        self.assertIn('cardamom-kouren-source-name', ids)
        self.assertNotIn('white-cardamom', ids)
        self.assertEqual(self.concepts['cardamom-kouren-source-name']['aliases'], ['구인', '蔻仁'])
        self.assertTrue(self.concepts['cardamom-kouren-source-name']['page'].endswith('#cardamom-kouren-source-name'))

    def test_qingyun_conditional_additions_do_not_become_basic_ingredients(self):
        rows = self.rows(C)
        self.assertEqual(len(rows), 13)
        self.assertEqual(sum('기본 구성.' in r['scope'] for r in rows), 12)
        self.assertFalse({'ginseng', 'atractylodes', 'coptis', 'angelica'} & {r['object'] for r in rows})
        self.assertIn('각 八分', next(r['scope'] for r in rows if r['object'] == 'chuanxiong'))
        self.assertIn('薑汁炒', next(r['scope'] for r in rows if r['object'] == 'arisaema'))
        self.assertIn('전탕 추가재료.', next(r['scope'] for r in rows if r['object'] == 'fresh-ginger'))

    def test_reverse_lookup_and_formula_herb_projections_preserve_every_source(self):
        pages = page_projections(self.payload)
        for fid in (Q, A, B, C):
            for row in self.rows(fid):
                herb = self.concepts[row['object']]['page'].split('#')[0]
                self.assertIn(self.concepts[fid]['label'], herb_formula_table(self.payload, herb))
                for page in (self.concepts[fid]['page'].split('#')[0], herb):
                    url = 'https://wiki.minseong.co.kr/' + page.removesuffix('.md') + '/'
                    self.assertTrue(any(n.get('@id') == RESOURCE + '#statement-' + row['id'] for n in pages[url]['payload']['@graph']))
            self.assertTrue(all(r['predicate'] in {'containsHerb', 'sharesNameWith'} for r in self.data['statements'] if r['subject'] == fid))
