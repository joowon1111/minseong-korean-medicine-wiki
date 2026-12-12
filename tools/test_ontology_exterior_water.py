"""Source-qualified exterior/heat/fluid formulas and bidirectional retrieval."""
import json
from collections import defaultdict
from copy import deepcopy
from html import unescape
from pathlib import Path
import unittest

from ontology import BASE, RESOURCE, build_ontology, page_projections, source_excerpt
from ontology_views import herb_formula_table, pattern_treatment_routes


MEMBERS = {
    'mahuang-shanghan': {'ephedra', 'cinnamon-twig', 'licorice', 'apricot-kernel'},
    'baihu-shanghan': {'anemarrhena', 'gypsum', 'licorice', 'oryza-rice'},
    'linggui-shanghan': {'poria', 'cinnamon-twig', 'atractylodes', 'licorice'},
    'linggui-jinkui': {'poria', 'cinnamon-twig', 'atractylodes', 'licorice'},
    'zhenwu-shanghan': {'poria', 'shaoyao-source-name', 'fresh-ginger', 'atractylodes', 'aconite'},
}
ROUTES = {
    'mahuang-shanghan': ('wind-cold-exterior-excess', 'promote-sweating-diffuse-lung'),
    'baihu-shanghan': ('yangming-qi-level-heat', 'clear-qi-heat-generate-fluids'),
    'linggui-shanghan': ('middle-yang-deficiency-fluid-upsurge', 'warm-yang-transform-fluid-support-spleen'),
    'linggui-jinkui': ('middle-yang-deficiency-fluid-upsurge', 'warm-yang-transform-fluid-support-spleen'),
    'zhenwu-shanghan': ('yang-deficiency-water-overflow', 'warm-yang-promote-water'),
}


class ExteriorWaterOntologyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(Path('data/ontology.json').read_text())
        cls.concepts = {c['id']: c for c in cls.data['concepts']}
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.pages = page_projections(cls.payload)

    def records(self, fid, predicate='containsHerb'):
        return [r for r in self.data['statements'] if r['subject'] == fid and r['predicate'] == predicate]

    def assert_members(self, data):
        for fid, expected in MEMBERS.items():
            self.assertEqual({r['object'] for r in data['statements']
                              if r['subject'] == fid and r['predicate'] == 'containsHerb'}, expected)

    def test_original_ingredient_sets_preserve_rice_apricot_and_unspecified_peony(self):
        self.assert_members(self.data)
        apricot = next(r for r in self.records('mahuang-shanghan') if r['object'] == 'apricot-kernel')
        self.assertIn('70개', apricot['quote'])
        self.assertIn('去皮尖', apricot['scope'])
        rice = next(r for r in self.records('baihu-shanghan') if r['object'] == 'oryza-rice')
        self.assertIn('6합', rice['quote'])
        aconite = next(r for r in self.records('zhenwu-shanghan') if r['object'] == 'aconite')
        self.assertIn('1매', aconite['quote'])
        self.assertIn('破八片', aconite['scope'])
        self.assertIn('若小便利者 去茯苓', aconite['scope'])

    def test_missing_rice_and_wrong_peony_identity_fail_the_reference_sets(self):
        missing = deepcopy(self.data)
        missing['statements'] = [r for r in missing['statements']
                                 if r['id'] != 'baihu-shanghan--containsHerb--oryza-rice']
        with self.assertRaises(AssertionError):
            self.assert_members(missing)
        wrong = deepcopy(self.data)
        next(r for r in wrong['statements'] if r['id'] ==
             'zhenwu-shanghan--containsHerb--shaoyao-source-name')['object'] = 'white-peony'
        with self.assertRaises(AssertionError):
            self.assert_members(wrong)

    def test_linggui_sources_keep_different_doses_and_processing(self):
        for r in self.records('linggui-shanghan'):
            self.assertIn('4:3:2:2', r['scope'])
            self.assertIn('甘草 二兩 炙', r['scope'])
        for r in self.records('linggui-jinkui'):
            self.assertIn('4:3:3:2', r['scope'])
            self.assertIn('생감초 사용 지시로 단정하지 않는다', r['scope'])
        self.assertEqual([r['object'] for r in self.records('linggui-shanghan', 'sharesNameWith')],
                         ['linggui-jinkui'])

    def test_all_compositions_export_identical_qualified_records_in_both_directions(self):
        """Compare statement identities, including two herb IDs sharing a page."""
        expected = defaultdict(set)
        for r in self.data['statements']:
            if r['predicate'] != 'containsHerb':
                continue
            for endpoint in ('subject', 'object'):
                path = self.concepts[r[endpoint]]['page'].split('#')[0]
                url = BASE + '/' + path[:-3] + '/'
                expected[url].add(RESOURCE + '#statement-' + r['id'])
                node = next(n for n in self.pages[url]['payload']['@graph']
                            if n['@id'] == RESOURCE + '#statement-' + r['id'])
                self.assertEqual(node['rdf:subject']['@id'], RESOURCE + '#' + r['subject'])
                self.assertEqual(node['rdf:object']['@id'], RESOURCE + '#' + r['object'])
                self.assertEqual(node['dcterms:description']['@value'], r['quote'])
                self.assertEqual(node['skos:scopeNote']['@value'], r['scope'])
                self.assertEqual(source_excerpt(r['source'], r['quote'], Path('docs')), r['quote'])
        for url, ids in expected.items():
            actual = {n['@id'] for n in self.pages[url]['payload']['@graph']
                      if n.get('rdf:predicate', {}).get('@id') == 'km:containsHerb'}
            self.assertEqual(actual, ids, url)

    def test_new_reverse_rows_preserve_each_formulation_and_scope(self):
        for fid in MEMBERS:
            for r in self.records(fid):
                path = self.concepts[r['object']]['page'].split('#')[0]
                table = unescape(herb_formula_table(self.payload, path))
                row = next(line for line in table.splitlines()
                           if self.concepts[fid]['label'] in line and r['scope'] in line)
                self.assertIn(self.concepts[r['object']]['label'], row)

    def test_fluid_heat_and_exterior_patterns_retain_distinct_qualified_routes(self):
        rendered = unescape(pattern_treatment_routes(self.payload))
        for fid, (pattern, principle) in ROUTES.items():
            contexts = self.records(fid, 'hasTraditionalPatternContext')
            self.assertEqual([r['object'] for r in contexts], [pattern])
            treatments = self.records(pattern, 'hasTraditionalTreatmentPrinciple')
            self.assertEqual([r['object'] for r in treatments], [principle])
            row = next(line for line in rendered.splitlines() if self.concepts[fid]['label'] in line)
            for r in contexts + treatments:
                self.assertIn(r['quote'], row)
                self.assertIn(r['scope'], row)
            # A shared interpretation passage must still select one source variant.
            matches = [line for line in rendered.splitlines() if all(
                text in line for text in (contexts[0]['quote'], contexts[0]['scope'],
                                          treatments[0]['quote']))]
            self.assertEqual(len(matches), 1)


if __name__ == '__main__':
    unittest.main()
