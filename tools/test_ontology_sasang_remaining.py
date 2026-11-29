"""Remaining ordinary Sasang CPG recipes, checked against explicit sources."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE


RECIPES = {
    'sasang-soeumin-insamgyejibujatang-cpg':
        'ginseng cinnamon-twig white-peony astragalus angelica licorice aconite fresh-ginger jujube-fruit',
    'sasang-soeumin-baekhao-buja-cpg-cpg':
        'white-hasuo atractylodes white-peony cinnamon-twig dried-ginger citrus-peel licorice aconite',
    'sasang-soeumin-gwangye-buja-ijung-tang-cpg':
        'ginseng atractylodes dried-ginger cinnamon-guangui-source-name white-peony citrus-peel licorice aconite',
    'sasang-soeumin-osuyubujairijung-tang-cpg':
        'ginseng atractylodes dried-ginger cinnamon-guangui-source-name white-peony citrus-peel licorice evodia-fruit fennel-fruit psoralea-fruit-source-name aconite',
    'sasang-soyangin-dojeokganggi-tang-cpg':
        'fresh-rehmannia akebia-stem scrophularia trichosanthes-seed peucedanum-root notopterygium angelica-pubescens schizonepeta saposhnikovia poria alisma',
    'sasang-soyangin-yangdokbaekho-tang-cpg':
        'gypsum fresh-rehmannia anemarrhena schizonepeta saposhnikovia arctium',
    'sasang-soyangin-dokhwaljihwang-tang-cpg':
        'prepared-rehmannia cornus-fruit poria alisma moutan saposhnikovia angelica-pubescens',
}


class RemainingSasangCompositionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))

    def rows(self, fid):
        return [r for r in self.data['statements']
                if r['subject'] == fid and r['predicate'] == 'containsHerb']

    def test_independent_ingredient_sets_and_source_layers(self):
        for fid, expected in RECIPES.items():
            with self.subTest(formula=fid):
                rows = self.rows(fid)
                self.assertEqual({r['object'] for r in rows}, set(expected.split()))
                self.assertEqual(len(rows), len(expected.split()))
                self.assertEqual(self.concepts[fid]['formulation_status'], 'documented-composition')
                self.assertTrue(all(r['evidence_layer'] == 'clinical-guideline' for r in rows))

    def test_dose_options_processing_and_adjunct_units_are_not_transferred(self):
        checks = [
            ('sasang-soeumin-insamgyejibujatang-cpg', 'ginseng', '인삼 4돈'),
            ('sasang-soeumin-insamgyejibujatang-cpg', 'aconite', '포부자 1돈 혹 2돈'),
            ('sasang-soeumin-insamgyejibujatang-cpg', 'fresh-ginger', '생강 3쪽'),
            ('sasang-soeumin-baekhao-buja-cpg-cpg', 'atractylodes', '백출(炒) 2돈'),
            ('sasang-soeumin-baekhao-buja-cpg-cpg', 'white-peony', '백작약(微炒) 2돈'),
            ('sasang-soeumin-baekhao-buja-cpg-cpg', 'aconite', '포부자 1돈'),
            ('sasang-soeumin-gwangye-buja-ijung-tang-cpg', 'ginseng', '인삼 3돈'),
            ('sasang-soeumin-osuyubujairijung-tang-cpg', 'ginseng', '인삼 2돈'),
            ('sasang-soeumin-osuyubujairijung-tang-cpg', 'atractylodes', '백출 2돈'),
            ('sasang-soeumin-osuyubujairijung-tang-cpg', 'psoralea-fruit-source-name', '파고지 1돈'),
            ('sasang-soyangin-dojeokganggi-tang-cpg', 'poria', '복령 1돈'),
            ('sasang-soyangin-dojeokganggi-tang-cpg', 'alisma', '택사 1돈'),
            ('sasang-soyangin-yangdokbaekho-tang-cpg', 'gypsum', '석고 5돈 혹 1냥'),
            ('sasang-soyangin-dokhwaljihwang-tang-cpg', 'poria', '복령 1돈 5푼'),
        ]
        for fid, herb, expected in checks:
            with self.subTest(formula=fid, herb=herb):
                row = next(r for r in self.rows(fid) if r['object'] == herb)
                self.assertIn(expected, row['scope'])
                self.assertIn(expected, row['quote'])
        self.assertIn('微炒', next(r for r in self.rows('sasang-soeumin-baekhao-buja-cpg-cpg')
                                   if r['object'] == 'white-peony')['scope'])

    def test_only_intentionally_name_only_records_remain(self):
        expected = {
            'taeeumjowi-sinchuk-mention', 'jowiseungcheong-sinchuk-mention',
            'sasang-soeumin-padu-dan-cpg', 'sasang-soyangin-gamsu-cheonil-hwan-cpg',
            'sasang-taeeumin-ungdam-san-cpg',
            'sasang-taeyangin-ogapi-jangcheok-tang-cpg-2015-mention',
            'sasang-taeyangin-mihudeung-sikjang-tang-cpg-2015-mention',
        }
        actual = {c['id'] for c in self.data['concepts'] if c.get('formulation_status') == 'name-only'}
        self.assertEqual(actual, expected)
        self.assertFalse(any(self.rows(fid) for fid in actual))

    def test_practitioner_pattern_question_and_all_new_inverse_projections(self):
        fid = 'sasang-soeumin-gwangye-buja-ijung-tang-cpg'
        stages = {r['object'] for r in self.data['statements']
                  if r['subject'] == fid and r['predicate'] == 'hasTraditionalPatternContext'}
        self.assertEqual(stages, {'sasang-soeumin-soeum-jari', 'sasang-soeumin-soeum-haricheongsu',
                                  'sasang-soeumin-soeum-janggweol', 'sasang-soeumin-soeum-eumseong-gyeogyang'})
        pages = page_projections(self.payload)
        for fid in RECIPES:
            for row in self.rows(fid):
                node = next(n for n in self.payload['@graph']
                            if n['@id'] == RESOURCE + '#statement-' + row['id'])
                for cid in (fid, row['object']):
                    page = self.concepts[cid]['page'].split('#')[0][:-3]
                    url = 'https://wiki.minseong.co.kr/' + page + '/'
                    self.assertIn(node, pages[url]['payload']['@graph'])

    def test_baekhao_full_guideline_and_summary_roles_stay_distinct(self):
        text = Path('docs/sasang-formula-cards/baekhao-ijung-tang.md').read_text()
        self.assertIn('별도 약미·포부자량은 제시되지 않습니다', text)
        self.assertIn('본지침의 권고안요약 R3는 8미', text)
        self.assertIn('1941년 석판본 PDF 84쪽', text)
        # The summary's name-only excerpt must not serve as ingredient evidence.
        for row in self.rows('sasang-soeumin-baekhao-buja-cpg-cpg'):
            self.assertTrue(row['source'].endswith('#baekhao-buja-cpg-guideline-composition'))


if __name__ == '__main__':
    unittest.main()
