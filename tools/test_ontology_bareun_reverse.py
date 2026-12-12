"""Composition questions for the source-reviewed Bareun formulary tranche."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table, variant_comparisons


class BareunReverseQuestions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.nodes = {n['@id']: n for n in cls.payload['@graph']}

    def rows(self, fid):
        return [s for s in self.data['statements']
                if s['subject'] == fid and s['predicate'] == 'containsHerb']

    def members(self, fid, base_only=False):
        return {s['object'] for s in self.rows(fid)
                if not base_only or '기본 구성.' in s['scope']}

    def test_liuyi_two_herbs_ratio_and_both_directions_have_the_same_source(self):
        fid = 'liuyi-san-shanghan-biaoben'
        self.assertEqual(self.members(fid), {'talc', 'licorice'})
        self.assertTrue(all('6:1' in s['scope'] for s in self.rows(fid)))
        pages = page_projections(self.payload)
        for herb, page in [('talc', 'herbs/talc.md'), ('licorice', 'herbs/licorice.md')]:
            table = herb_formula_table(self.payload, page)
            self.assertIn('상한표본심법유췌', table)
            self.assertIn('/formulas/liuyi-san/#source-composition', table)
            record = next(n for n in self.nodes.values() if n.get('@type') == 'rdf:Statement'
                          and n['rdf:subject']['@id'] == RESOURCE + '#' + fid
                          and n['rdf:object']['@id'] == RESOURCE + '#' + herb)
            for endpoint in ('rdf:subject', 'rdf:object'):
                url = self.nodes[record[endpoint]['@id']]['foaf:page']['@id'].split('#')[0]
                self.assertIn(record, pages[url]['payload']['@graph'])

    def test_xigan_nineteen_herbs_include_forsythia_from_official_database(self):
        rows = self.rows('xigan-mingmu-tang-donguibogam-db')
        self.assertEqual(len(rows), 19)
        self.assertIn('forsythia', {s['object'] for s in rows})
        self.assertTrue(all('1.875g' in s['quote'] for s in rows))

    def test_sigyeong_ginger_is_an_adjunct_to_nine_base_members(self):
        fid = 'sigyeong-banha-donguibogam-db'
        self.assertEqual(len(self.members(fid, True)), 9)
        self.assertEqual(self.members(fid) - self.members(fid, True), {'fresh-ginger'})
        self.assertFalse({'ginseng', 'jujube-fruit'} & self.members(fid))

    def test_huangqin_single_herb_and_dysentery_seven_are_separate(self):
        one = 'huangqin-wan-zhengzhi-youke-bleeding-one'
        seven = 'huangqin-wan-zhengzhi-youke-dysentery-seven'
        self.assertEqual(self.members(one), {'scutellaria'})
        self.assertEqual(len(self.members(seven)), 7)
        self.assertNotIn('honey', self.members(one))
        self.assertIn('출혈', ''.join(s['quote'] for s in self.rows(one)))

    def test_zhike_pregnancy_two_do_not_inherit_areca_or_cyperus(self):
        self.assertEqual(self.members('zhike-san-benshi-pregnancy-two'),
                         {'citrus-aurantium-immature', 'licorice'})
        self.assertEqual(self.members('zhike-san-benshi-epigastric-four'),
                         {'citrus-aurantium-immature', 'atractylodes', 'cyperus', 'areca-seed-source-name'})

    def test_danggui_eight_and_nine_and_wuling_units_remain_source_specific(self):
        old = self.members('danggui-susan-yixuerumen')
        new = self.members('danggui-susan-shenshi-eight')
        self.assertEqual(len(new), 8)
        self.assertEqual(len(old), 9)
        self.assertEqual(len(old - new), 1)
        self.assertIn('cinnamon', next(iter(old - new)))
        self.assertEqual(self.members('wuling-shanghan'), self.members('wuling-jinkui'))
        self.assertTrue(all('分' in s['scope'] for s in self.rows('wuling-jinkui')))
        rendered = variant_comparisons(self.payload)
        self.assertIn('잡병원류서촉 8미형', rendered)
        self.assertIn('금궤요략 담음해수병 수록형', rendered)

    def test_gourd_parts_and_bile_preparation_are_not_collapsed(self):
        self.assertIn('guazi-jinkui-source-name', self.members('dahuang-mudan-jinkui'))
        self.assertNotIn('trichosanthes-seed', self.members('dahuang-mudan-jinkui'))
        self.assertIn('gualou-source-name', self.members('shangxia-fenxiao-daoqi-tang-wanbing'))
        self.assertIn('trichosanthes-root', self.members('huanglian-dihuang-tang-wanbing'))
        self.assertIn('bile-prepared-arisaema', self.members('yiqi-anshen-tang-shenshi-dream'))
        self.assertNotIn('arisaema', self.members('yiqi-anshen-tang-shenshi-dream'))
        self.assertNotIn('atractylodes-lancea', self.members('xingqi-xiangsu-san-wanbing'))

    def test_shenshi_ten_salt_and_eleven_honey_forms_keep_asparagus_separate(self):
        ten = 'ziyin-jianghuo-shenshi-blood-heat-ten'
        eleven = 'ziyin-jianghuo-shenshi-eleven'
        self.assertEqual(len(self.members(ten, True)), 10)
        self.assertEqual(len(self.members(eleven, True)), 11)
        self.assertEqual(self.members(eleven, True) - self.members(ten, True),
                         {'asparagus-root'})
        self.assertTrue(all('鹽知母' in s['quote'] for s in self.rows(ten)))
        self.assertIn('밀제', ''.join(s['scope'] for s in self.rows(eleven)))

    def test_all_48_reviewed_sources_have_public_herb_routes_and_no_efficacy_edges(self):
        reviewed = json.loads(Path('reports/formula-herb-reverse-2026-12-09/reviewed-formulations.json').read_text())
        self.assertEqual(len(reviewed), 48)
        concepts = {c['id']: c for c in self.data['concepts']}
        for item in reviewed:
            rows = self.rows(item['formula'])
            self.assertTrue(rows, item['formula'])
            self.assertTrue(all(s['source'] == item['source'] for s in rows))
            for row in rows:
                page = concepts[row['object']]['page'].split('#')[0]
                self.assertTrue(page.startswith('herbs/'), row['object'])
                self.assertIn('<!-- MINSEONG_ONTOLOGY_HERB_FORMULAS -->', Path('docs', page).read_text())
            self.assertTrue(all(s['predicate'] in {'containsHerb', 'sharesNameWith'}
                                for s in self.data['statements'] if s['subject'] == item['formula']))


if __name__ == '__main__':
    unittest.main()
