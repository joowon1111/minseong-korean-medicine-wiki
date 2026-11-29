"""Source-reviewed variant contracts, independent of the curated record lists."""
from copy import deepcopy
from html import unescape
import json
from pathlib import Path
import unittest

from ontology import BASE, RESOURCE, build_ontology, page_projections, source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes, variant_comparisons


JINKUI = 'zhigancao-tang-jinkui-qianjinyi'
NOSE = 'jingjie-lianqiao-tang-wanbing-nose'
BANGYAK = 'ziyin-jianghuo-tang-bangyak-db'
# Checked against Jinkui's Qianjinyi appendix, Wanbing Huichun's nose chapter,
# and KTKP P0004065. Adjuncts are deliberately outside the base-member sets.
EXPECTED = {
    JINKUI: set('licorice cinnamon-twig fresh-ginger ophiopogon cannabis-seed '
                'ginseng donkey-hide-gelatin jujube-fruit fresh-rehmannia'.split()),
    NOSE: set('schizonepeta bupleurum chuanxiong angelica fresh-rehmannia '
              'shaoyao-source-name angelica-dahurica saposhnikovia mint gardenia '
              'scutellaria platycodon forsythia licorice'.split()),
    BANGYAK: set('licorice angelica ophiopogon white-peony atractylodes '
                 'fresh-rehmannia prepared-rehmannia anemarrhena citrus-peel '
                 'phellodendron'.split()),
}


class SourceVariantTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.pages = page_projections(cls.payload)

    def rows(self, subject, predicate='containsHerb'):
        return [r for r in self.data['statements']
                if r['subject'] == subject and r['predicate'] == predicate]

    def members(self, subject):
        return {r['object'] for r in self.rows(subject)}

    def assert_base_contracts(self, records):
        for fid, expected in EXPECTED.items():
            actual = {r['object'] for r in records if r['subject'] == fid
                      and r['predicate'] == 'containsHerb' and '기본 구성.' in r['scope']}
            self.assertEqual(actual, expected, fid)

    def test_independent_base_sets_and_separate_decoction_adjuncts(self):
        self.assert_base_contracts(self.data['statements'])
        self.assertEqual(self.members(JINKUI), EXPECTED[JINKUI])
        self.assertEqual(self.members(NOSE), EXPECTED[NOSE])
        self.assertEqual(self.members(BANGYAK) - EXPECTED[BANGYAK],
                         {'fresh-ginger', 'jujube-fruit'})
        for r in self.rows(BANGYAK):
            if r['object'] in {'fresh-ginger', 'jujube-fruit'}:
                self.assertIn('기본 약미 외 전탕 추가재료', r['scope'])

    def test_collapsed_peony_and_borrowed_asparagus_fail_the_contract(self):
        for fid, before, after in [(NOSE, 'shaoyao-source-name', 'white-peony'),
                                    (BANGYAK, 'ophiopogon', 'asparagus-root')]:
            records = deepcopy(self.data['statements'])
            next(r for r in records if r['subject'] == fid
                 and r['predicate'] == 'containsHerb' and r['object'] == before)['object'] = after
            with self.subTest(fid=fid), self.assertRaises(AssertionError):
                self.assert_base_contracts(records)

    def test_jinkui_half_sheng_and_preparation_do_not_inherit_song_annotations(self):
        r = next(r for r in self.rows(JINKUI) if r['object'] == 'ophiopogon')
        self.assertIn('麥門冬（半升）', r['quote'])
        self.assertNotIn('去心', r['quote'])
        song = next(r for r in self.rows('zhigancao-tang-shanghan')
                    if r['object'] == 'ophiopogon')
        self.assertIn('반근', song['quote'])
        self.assertIn('심 제거', song['quote'])
        self.assertIn('아교는 거재 후 용화', r['scope'])

    def test_nose_and_ear_preserve_raw_peony_and_distinct_members(self):
        ear = self.members('jingjie-lianqiao-tang-wanbing-ear')
        self.assertEqual(self.members(NOSE) - ear,
                         {'fresh-rehmannia', 'mint', 'shaoyao-source-name'})
        self.assertEqual(ear - self.members(NOSE),
                         {'citrus-aurantium-immature', 'white-peony'})
        self.assertFalse({'fresh-ginger', 'jujube-fruit', 'coptis', 'phellodendron',
                          'honeysuckle', 'arctium'} & self.members(NOSE))

    def test_bangyak_database_doses_processing_and_additional_dates(self):
        rows = {r['object']: r for r in self.rows(BANGYAK)}
        for hid, text in [('white-peony', '4.875 g'), ('fresh-rehmannia', '술로 볶는다'),
                          ('anemarrhena', '소금물로 볶는다'),
                          ('phellodendron', '소금물로 볶는다')]:
            self.assertIn(text, rows[hid]['quote'])
        self.assertIn('대조 2매', rows['jujube-fruit']['quote'])
        self.assertFalse({'asparagus-root', 'astragalus', 'sour-jujube'}
                         & self.members(BANGYAK))

    def test_each_variant_has_qualified_name_and_complete_context_routes(self):
        for fid in EXPECTED:
            pairs = self.rows(fid, 'sharesNameWith')
            self.assertEqual(len(pairs), 1)
            self.assertNotEqual(pairs[0]['subject'], pairs[0]['object'])
            contexts = self.rows(fid, 'hasTraditionalPatternContext')
            self.assertEqual(len(contexts), 1)
            self.assertTrue(self.rows(contexts[0]['object'], 'hasTraditionalTreatmentPrinciple'))
        jinkui = self.rows(JINKUI, 'hasTraditionalPatternContext')[0]['object']
        self.assertNotEqual(jinkui, 'pattern-zhigancao-tang')
        self.assertNotEqual(self.rows(NOSE, 'hasTraditionalPatternContext')[0]['object'],
                            'pattern-jingjie-lianqiao-tang')

    def test_source_qualifications_survive_page_exports_and_reverse_views(self):
        reverse = {}
        records = [r for fid in EXPECTED for r in self.rows(fid)]
        for r in records:
            self.assertEqual(source_excerpt(r['source'], r['quote'], Path('docs')), r['quote'])
            for endpoint in ('subject', 'object'):
                path = self.concepts[r[endpoint]]['page'].split('#')[0]
                url = BASE + '/' + path[:-3] + '/'
                nodes = {n['@id']: n for n in self.pages[url]['payload']['@graph']}
                node = nodes[RESOURCE + '#statement-' + r['id']]
                self.assertEqual(node['dcterms:description']['@value'], r['quote'])
                self.assertEqual(node['skos:scopeNote']['@value'], r['scope'])
            path = self.concepts[r['object']]['page'].split('#')[0]
            if path not in reverse:
                reverse[path] = unescape(herb_formula_table(self.payload, path))
            self.assertTrue(any(self.concepts[r['subject']]['label'] in line and r['scope'] in line
                                for line in reverse[path].splitlines()), r['id'])
        comparisons = unescape(variant_comparisons(self.payload))
        routes = unescape(pattern_treatment_routes(self.payload))
        for fid in EXPECTED:
            self.assertIn(self.concepts[fid]['label'], comparisons)
            self.assertIn(self.concepts[fid]['label'], routes)


if __name__ == '__main__':
    unittest.main()
