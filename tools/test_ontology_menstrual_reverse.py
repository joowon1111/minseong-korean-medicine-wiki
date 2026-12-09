"""Source-specific menstrual formulations and ingredient reverse discovery."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table, composition_tables


class MenstrualReverse(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.concepts = {c['id']: c for c in cls.data['concepts']}

    def rows(self, fid):
        return [r for r in self.data['statements']
                if r['subject'] == fid and r['predicate'] == 'containsHerb']

    def members(self, fid):
        return {r['object'] for r in self.rows(fid)}

    def test_gujin_thirteen_and_decoction_ginger_stay_out_of_wanbing_basic_ten(self):
        fid = 'tiaojing-zhongyu-gujin-thirteen'
        rows = self.rows(fid)
        self.assertEqual(len(rows), 14)
        self.assertEqual(sum('기본 구성.' in r['scope'] for r in rows), 13)
        self.assertIn('전탕 추가재료.', next(r['scope'] for r in rows if r['object'] == 'fresh-ginger'))
        old = self.members('tiaojing-zhongyu-tang-wanbing') - {'fresh-ginger'}
        self.assertEqual(len(old), 10)
        self.assertTrue({'guangui-classical-source-name', 'dried-ginger', 'mugwort-leaf'} <= self.members(fid))
        self.assertFalse({'guangui-classical-source-name', 'dried-ginger', 'mugwort-leaf'} & old)

    def test_original_name_and_processed_ginger_are_preserved_between_sources(self):
        a = self.rows('tiaojing-zhongyu-gujin-thirteen')
        b = self.rows('tiaojing-zhongyu-database-b-thirteen')
        self.assertEqual(len(b), 13)
        self.assertIn('nanxiong-source-name', {r['object'] for r in a})
        self.assertIn('angelica-body-source-name', {r['object'] for r in a})
        self.assertNotIn('nanxiong-source-name', {r['object'] for r in b})
        self.assertIn('chuanxiong', {r['object'] for r in b})
        self.assertIn('炮', next(r['scope'] for r in a if r['object'] == 'dried-ginger'))
        self.assertIn('볶음', next(r['scope'] for r in b if r['object'] == 'dried-ginger'))
        self.assertTrue(all('g' not in r['scope'] for r in a))
        self.assertNotIn('fresh-ginger', {r['object'] for r in b})

    def test_aifu_six_does_not_inherit_eight_herb_quantities_or_pill_count(self):
        eight = 'aifu-nuangong-wanbing-eight'
        six = 'aifu-nuangong-gujin-six'
        self.assertEqual(len(self.members(eight)), 8)
        self.assertEqual(len(self.members(six)), 6)
        self.assertEqual(self.members(eight) - self.members(six), {'corydalis', 'licorice'})
        self.assertNotIn('vinegar', self.members(eight))
        self.assertTrue(all('七八十丸' in r['scope'] for r in self.rows(eight)))
        self.assertTrue(all('약미만 대조' in r['scope'] for r in self.rows(six)))

    def test_qingre_eleven_has_no_invented_equal_parts_or_conditional_additions(self):
        rows = self.rows('qingre-tiaoxue-gujin-eleven')
        self.assertEqual(len(rows), 11)
        self.assertFalse({'bupleurum', 'scutellaria'} & {r['object'] for r in rows})
        self.assertIn('fresh-rehmannia', {r['object'] for r in rows})
        self.assertNotIn('prepared-rehmannia', {r['object'] for r in rows})
        self.assertIn('zedoary-rhizome', {r['object'] for r in rows})
        self.assertTrue(all('개별 약량 미기재' in r['scope'] for r in rows))

    def test_all_five_formulations_have_visible_reverse_tables_and_both_projections(self):
        ids = ['tiaojing-zhongyu-gujin-thirteen', 'tiaojing-zhongyu-database-b-thirteen',
               'aifu-nuangong-wanbing-eight', 'aifu-nuangong-gujin-six', 'qingre-tiaoxue-gujin-eleven']
        pages = page_projections(self.payload)
        table = composition_tables(self.payload)
        for fid in ids:
            self.assertIn(self.concepts[fid]['label'], table)
            for r in self.rows(fid):
                herb = self.concepts[r['object']]['page'].split('#')[0]
                self.assertIn(self.concepts[fid]['label'], herb_formula_table(self.payload, herb))
                for page in [self.concepts[fid]['page'].split('#')[0], herb]:
                    url = 'https://wiki.minseong.co.kr/' + page.removesuffix('.md') + '/'
                    self.assertTrue(any(n.get('@id') == RESOURCE + '#statement-' + r['id']
                                        for n in pages[url]['payload']['@graph']))
            self.assertTrue(all(r['predicate'] in {'containsHerb', 'sharesNameWith'}
                                for r in self.data['statements'] if r['subject'] == fid))
