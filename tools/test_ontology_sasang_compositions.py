"""Independent CPG ingredient contracts, NIKOM summary pp.78/79/82/83."""
import json
from pathlib import Path
import unittest

from ontology import build_ontology, page_projections, RESOURCE
from ontology_views import herb_formula_table


class SasangCompositionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))

    def rows(self, fid):
        return [r for r in self.data['statements']
                if r['subject'] == fid and r['predicate'] == 'containsHerb']

    def test_independent_cpg_ingredient_sets(self):
        # These sets follow the source, not a generated ontology snapshot.
        expected = {
            'sasang-soeumin-soeum-gunggwihyangso-cpg':
                'cyperus perilla-leaf chuanxiong angelica atractylodes-lancea citrus-peel licorice scallion-white fresh-ginger jujube-fruit',
            'sasang-soeumin-soeum-doksampalmulgunja-cpg':
                'ginseng astragalus atractylodes white-peony angelica chuanxiong citrus-peel licorice fresh-ginger jujube-fruit',
            'sasang-soeumin-soeum-insamosuyu-cpg':
                'ginseng evodia-fruit fresh-ginger white-peony angelica cinnamon-guangui-source-name',
            'sasang-soeumin-soeum-seungyangikgi-buja-cpg':
                'ginseng cinnamon-twig white-peony astragalus white-hasuo cinnamon-guangui-source-name angelica licorice aconite fresh-ginger jujube-fruit',
            'sasang-soeumin-soeum-insam-gwangye-buja-cpg':
                'ginseng cinnamon-guangui-source-name astragalus white-peony angelica licorice aconite fresh-ginger jujube-fruit',
            'sasang-soyangin-soyang-sukjihwanggosam-cpg':
                'prepared-rehmannia cornus-fruit white-poria alisma anemarrhena phellodendron sophora-root',
            'sasang-soyangin-soyang-sibimijihwang-cpg':
                'prepared-rehmannia cornus-fruit white-poria alisma moutan digupi scrophularia wolfberry-fruit rubus-fruit plantago-seed schizonepeta saposhnikovia',
            'sasang-taeeumin-taeeum-bopyewon-cpg': 'ophiopogon platycodon schisandra',
        }
        for fid, herbs in expected.items():
            with self.subTest(formula=fid):
                rows = self.rows(fid)
                self.assertEqual({r['object'] for r in rows}, set(herbs.split()))
                self.assertEqual(len(rows), len(herbs.split()))
                self.assertEqual(self.concepts[fid]['formulation_status'], 'documented-composition')
                self.assertTrue(all(r['evidence_layer'] == 'clinical-guideline' for r in rows))

    def test_quantity_processing_and_count_units_remain_explicit(self):
        cases = [
            ('sasang-soeumin-soeum-doksampalmulgunja-cpg', 'ginseng', '인삼 1냥'),
            ('sasang-soeumin-soeum-insamosuyu-cpg', 'fresh-ginger', '생강 3돈'),
            ('sasang-soeumin-soeum-insam-gwangye-buja-cpg', 'ginseng', '인삼 5돈 혹은 1냥'),
            ('sasang-soeumin-soeum-insam-gwangye-buja-cpg', 'aconite', '포부자 2돈 혹 2돈 5푼'),
            ('sasang-soeumin-soeum-seungyangikgi-buja-cpg', 'aconite', '포부자 1돈 혹 2돈'),
            ('sasang-soeumin-soeum-gunggwihyangso-cpg', 'scallion-white', '총백 다섯 줄기'),
            ('sasang-soyangin-soyang-sibimijihwang-cpg', 'white-poria', '백복령 1돈 5푼'),
            ('sasang-taeeumin-taeeum-bopyewon-cpg', 'ophiopogon', '맥문동 3돈'),
        ]
        for fid, herb, dose in cases:
            with self.subTest(formula=fid, herb=herb):
                row = next(r for r in self.rows(fid) if r['object'] == herb)
                self.assertIn(dose, row['scope'])
                self.assertIn(dose, row['quote'])
                if herb == 'aconite':
                    self.assertIn('부자炮', row['scope'])

    def test_stage_question_reaches_composition_and_both_page_projections(self):
        fid = 'sasang-soeumin-soeum-doksampalmulgunja-cpg'
        stages = {r['object'] for r in self.data['statements']
                  if r['subject'] == fid and r['predicate'] == 'hasTraditionalPatternContext'}
        self.assertEqual(stages, {'sasang-soeumin-ulgwang-late', 'sasang-soeumin-ulgwang-gworeum'})
        pages = page_projections(self.payload)
        for row in self.rows(fid):
            node = next(n for n in self.payload['@graph']
                        if n['@id'] == RESOURCE + '#statement-' + row['id'])
            for cid in (fid, row['object']):
                suffix = self.concepts[cid]['page'].split('#')[0][:-3]
                page = 'https://wiki.minseong.co.kr/' + suffix + '/'
                self.assertIn(node, pages[page]['payload']['@graph'])
        self.assertIn('독삼팔물군자탕 — 지침형', herb_formula_table(self.payload, 'herbs/ginseng.md'))

    def test_classical_taeyangin_and_historical_mentions_keep_their_qualification(self):
        ids = ['taeeumjowi-sinchuk-mention', 'jowiseungcheong-sinchuk-mention',
               'sasang-taeyangin-ogapi-jangcheok-tang-cpg-2015-mention',
               'sasang-taeyangin-mihudeung-sikjang-tang-cpg-2015-mention',
               'sasang-soeumin-padu-dan-cpg', 'sasang-soyangin-gamsu-cheonil-hwan-cpg']
        for fid in ids:
            self.assertEqual(self.concepts[fid]['formulation_status'], 'name-only')
            self.assertEqual(self.rows(fid), [])


if __name__ == '__main__':
    unittest.main()
