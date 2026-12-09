"""Questions about source variants, dosage scope and reverse discovery."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table, variant_comparisons


class VariantFollowup(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))

    def rows(self, fid):
        return [s for s in self.data['statements']
                if s['subject'] == fid and s['predicate'] == 'containsHerb']

    def members(self, fid):
        return {s['object'] for s in self.rows(fid)}

    def test_jiegu_three_do_not_inherit_wanbing_nine(self):
        rows = self.rows('huanglian-tang-zhunsheng-jiegu-three')
        self.assertEqual({r['object'] for r in rows}, {'coptis', 'angelica', 'licorice'})
        self.assertTrue(all('2:2:1' in r['scope']
                            and '매회 五錢' in r['scope'] for r in rows))
        self.assertIn('炙', next(r['quote'] for r in rows if r['object'] == 'licorice'))

    def test_taiwan_ginger_and_jujube_have_decoction_only_scope(self):
        rows = self.rows('yupingfeng-taiwan-standard-decoction')
        self.assertEqual(len(rows), 5)
        basic = {r['object'] for r in rows if '기본 구성.' in r['scope']}
        self.assertEqual(basic, {'astragalus', 'saposhnikovia', 'atractylodes'})
        for r in rows:
            if r['object'] in {'fresh-ginger', 'jujube-fruit'}:
                self.assertIn('탕제 첨가재료.', r['scope'])
                self.assertIn('전통 제제에는 넣지', r['scope'])
        self.assertNotIn('fresh-ginger', self.members('yupingfeng-danxi'))

    def test_bulsu_same_ratio_different_single_dose(self):
        rows = self.rows('bulsu-san-zhunsheng-xu-wenzhong')
        self.assertEqual({r['object'] for r in rows}, self.members('bulsu-san-benshi'))
        self.assertTrue(all('매회 三錢' in r['scope'] and '매회 二錢' in r['scope'] for r in rows))
        self.assertTrue(all('張氏方等分 주석은 별도' in r['scope'] for r in rows))

    def test_yijian_note_excludes_muxiang_and_does_not_import_doses_or_adjuncts(self):
        fid = 'renshen-suyin-guofang-yijian-note-ten'
        self.assertEqual(len(self.members(fid)), 10)
        self.assertFalse(self.members(fid) & {'aucklandia', 'fresh-ginger', 'jujube-fruit'})
        old = self.members('renshen-suyin-guofang') - {'fresh-ginger', 'jujube-fruit'}
        self.assertEqual(old - self.members(fid), {'aucklandia'})
        self.assertTrue(all('약량·포제·매회량 미확정' in r['scope'] for r in self.rows(fid)))

    def test_reverse_tables_and_page_projections_retain_each_source(self):
        pages = page_projections(self.payload)
        concepts = {c['id']: c for c in self.data['concepts']}
        ids = ['huanglian-tang-zhunsheng-jiegu-three', 'yupingfeng-taiwan-standard-decoction',
               'bulsu-san-zhunsheng-xu-wenzhong', 'renshen-suyin-guofang-yijian-note-ten']
        for fid in ids:
            for r in self.rows(fid):
                herb = concepts[r['object']]['page'].split('#')[0]
                self.assertIn(concepts[fid]['label'], herb_formula_table(self.payload, herb))
                for page in [concepts[fid]['page'].split('#')[0], herb]:
                    url = 'https://wiki.minseong.co.kr/' + page.removesuffix('.md') + '/'
                    self.assertTrue(any(n.get('@id') == RESOURCE + '#statement-' + r['id']
                                        for n in pages[url]['payload']['@graph']))
            self.assertTrue(all(r['predicate'] in {'containsHerb', 'sharesNameWith'}
                                for r in self.data['statements'] if r['subject'] == fid))
        compared = variant_comparisons(self.payload)
        for fid in ids:
            self.assertIn(concepts[fid]['label'], compared)
