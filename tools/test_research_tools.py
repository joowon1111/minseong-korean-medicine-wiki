"""Question retrieval, source tampering and ambiguous excerpt regressions."""
from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest

from ontology import RESOURCE, build_ontology, source_locator
from research_tools import ResearchTools


class SourceCoordinates(unittest.TestCase):
    def test_unicode_crlf_bom_hidden_duplicates_and_sibling_sections(self):
        quote = '桂枝 二兩 · 계지 🌿'
        raw = ('\ufeff---\ntitle: ' + quote + '\n---\n# 제목\n'
               '<!-- ' + quote + ' -->\n## 원문 {#recipe}\n'
               '```text\n' + quote + '\n```\n'
               '<script>' + quote + '</script>\n'
               '`' + quote + '`\n    ' + quote + '\n'
               + quote + '\n### 제법\n' + quote + '\n'
               '## 이본 {#other}\n' + quote + '\n')
        with tempfile.TemporaryDirectory() as temp:
            docs = Path(temp)
            file = docs / 'test.md'
            file.write_bytes(raw.replace('\n', '\r\n').encode('utf-8'))
            loc = source_locator('test.md#recipe', quote, docs)
            text = file.read_text(encoding='utf-8-sig')
            self.assertEqual(len(loc['matches']), 2)
            for match in loc['matches']:
                self.assertEqual(text[match['start']:match['end']], quote)
                self.assertEqual(match['line_start'], text[:match['start']].count('\n') + 1)
                self.assertLess(match['end'], text.index('## 이본'))
            self.assertEqual(loc['representation'], 'source-markdown-utf8-sig-lf-v1')
            # A change outside the cited section still changes the source revision.
            file.write_text(text + '새 주석\n', encoding='utf-8')
            fresh = source_locator('test.md#recipe', quote, docs)
            self.assertNotEqual(loc['source_sha256'], fresh['source_sha256'])

    def test_hidden_only_and_wrong_section_fail(self):
        with tempfile.TemporaryDirectory() as temp:
            docs = Path(temp)
            (docs / 'test.md').write_text('# 시험\n## 첫째 {#one}\n<!-- 桂枝 -->\n'
                                          '## 둘째 {#two}\n桂枝\n')
            with self.assertRaises(ValueError):
                source_locator('test.md#one', '桂枝', docs)
            with self.assertRaises(ValueError):
                source_locator('../test.md', '桂枝', docs)


class ResearchRetrieval(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload, _ = build_ontology(Path('docs'), Path('data/ontology.json'))
        cls.tools = ResearchTools(cls.payload, Path('docs'))

    def test_wuling_question_keeps_source_variants_and_ingredient_scopes(self):
        results = self.tools.search('五苓散', kind='Formula', limit=100)
        ids = {r['@id'] for r in results['items']}
        self.assertIn(RESOURCE + '#wuling-shanghan', ids)
        self.assertIn(RESOURCE + '#wuling-jinkui', ids)
        for variant in ('wuling-shanghan', 'wuling-jinkui'):
            rows = self.tools.statements(variant, predicate='containsHerb', direction='outgoing')
            self.assertEqual(len(rows['items']), 5)
            for row in rows['items']:
                self.assertEqual(row['rdf:subject']['@id'], RESOURCE + '#' + variant)
                evidence = self.tools.passage(row['@id'])
                self.assertEqual(evidence['statement'], row)
                self.assertTrue(row['skos:scopeNote']['@value'])
                self.assertTrue(all(m['exact'] == row['dcterms:description']['@value']
                                    for m in evidence['matches']))

    def test_cinnamon_aliases_do_not_merge_and_reverse_query_keeps_direction(self):
        self.assertEqual([r['@id'] for r in self.tools.search('桂枝', kind='Herb')['items']],
                         [RESOURCE + '#cinnamon-twig'])
        self.assertEqual([r['@id'] for r in self.tools.search('肉桂', kind='Herb')['items']],
                         [RESOURCE + '#cinnamon-bark'])
        rows = self.tools.statements('cinnamon-twig', predicate='containsHerb',
                                     direction='incoming', limit=100)
        self.assertTrue(rows['items'])
        self.assertTrue(all(r['rdf:object']['@id'] == RESOURCE + '#cinnamon-twig'
                            for r in rows['items']))

    def test_pagination_retains_qualified_records_without_transitive_edges(self):
        all_rows = self.tools.statements('cinnamon-twig', predicate='containsHerb', limit=100)
        first = self.tools.statements('cinnamon-twig', predicate='containsHerb', limit=2)
        second = self.tools.statements('cinnamon-twig', predicate='containsHerb', offset=2, limit=2)
        self.assertEqual(first['next_offset'], 2)
        self.assertEqual(first['items'] + second['items'], all_rows['items'][:4])
        originals = {r['@id']: r for r in self.payload['@graph']}
        self.assertTrue(all(originals[r['@id']] == r for r in all_rows['items']))
        with self.assertRaises(ValueError):
            self.tools.statements('오령산')
        with self.assertRaises(ValueError):
            self.tools.search('桂枝', limit=101)
        with self.assertRaises(ValueError):
            self.tools.statements('cinnamon-twig', predicate='provesEfficacy')

    def test_tampered_locator_is_rejected_before_context_is_returned(self):
        payload = deepcopy(self.payload)
        row = next(n for n in payload['@graph'] if n.get('@type') == 'rdf:Statement')
        row['km:sourceLocator']['@value']['source_sha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'Source changed'):
            ResearchTools(payload, Path('docs')).passage(row['@id'])

    def test_spacing_search_keeps_ranking_and_exact_herb_identities(self):
        for plain, spaced, kind in [('오령산', '오 령 산', 'Formula'),
                                     ('桂枝', '桂 枝', 'Herb')]:
            self.assertEqual(self.tools.search(plain, kind=kind),
                             self.tools.search(spaced, kind=kind))
        with self.assertRaises(ValueError):
            self.tools.search('계지', kind='Unknown')

    def test_compare_wuling_keeps_quantities_sources_and_all_original_records(self):
        result = self.tools.compare(['wuling-shanghan', 'wuling-jinkui'])
        self.assertEqual(len(result['items']), 5)
        self.assertEqual(len(result['shared_registered_herb_ids']), 5)
        originals = {r['@id']: r for r in self.tools.records}
        for item in result['items']:
            for cell in item['cells']:
                self.assertEqual(cell['registration_status'], 'recorded')
                for row in cell['statements']:
                    self.assertEqual(row, originals[row['@id']])
                    self.assertEqual(row['rdf:subject']['@id'], cell['formula_id'])
        alisma = next(item for item in result['items']
                      if item['herb']['@id'] == RESOURCE + '#alisma')
        song, jinkui = (cell['statements'][0] for cell in alisma['cells'])
        self.assertIn('1량6수', song['dcterms:description']['@value'])
        self.assertIn('一兩一分', jinkui['dcterms:description']['@value'])
        self.assertNotEqual(song['dcterms:source'], jinkui['dcterms:source'])

    def test_compare_missing_registration_is_not_an_absence_claim(self):
        result = self.tools.compare(['suanzaoren-jinkui', 'suanzaoren-donguibogam'])
        ginseng = next(item for item in result['items']
                       if item['herb']['@id'] == RESOURCE + '#ginseng')
        self.assertEqual(ginseng['cells'][0]['registration_status'], 'not-recorded-in-curated-data')
        self.assertEqual(ginseng['cells'][0]['statements'], [])
        self.assertTrue(ginseng['cells'][1]['statements'])
        self.assertNotIn(RESOURCE + '#ginseng', result['shared_registered_herb_ids'])

    def test_name_only_formula_does_not_borrow_its_namesakes_composition(self):
        result = self.tools.compare(['taeeumjowi-sinchuk-mention', 'taeeumjowi-cpg-2022-eight'])
        self.assertTrue(result['items'])
        self.assertEqual(result['shared_registered_herb_ids'], [])
        for item in result['items']:
            self.assertEqual(item['cells'][0]['registration_status'], 'not-recorded-in-curated-data')
            self.assertEqual(item['cells'][0]['statements'], [])
            self.assertTrue(item['cells'][1]['statements'])

    def test_pairs_retains_each_wuling_variant_and_supporting_rows(self):
        result = self.tools.pairs(['polyporus', 'alisma'], limit=100)
        rows = {match['formula']['@id']: match for match in result['items']}
        for formula in ('wuling-shanghan', 'wuling-jinkui'):
            match = rows[RESOURCE + '#' + formula]
            self.assertEqual({r['rdf:object']['@id'] for r in match['statements']},
                             {RESOURCE + '#polyporus', RESOURCE + '#alisma'})
            self.assertTrue(all(r['rdf:subject']['@id'] == match['formula']['@id']
                                for r in match['statements']))
        first = self.tools.pairs(['polyporus', 'alisma'], limit=1)
        second = self.tools.pairs(['polyporus', 'alisma'], offset=1, limit=1)
        self.assertEqual(first['items'] + second['items'], result['items'][:2])
        self.assertEqual(first['next_offset'], 1)

    def test_pairs_preserves_decoction_adjunct_scope(self):
        result = self.tools.pairs(['fresh-ginger', 'jujube-fruit'], limit=100)
        guibi = next(match for match in result['items']
                     if match['formula']['@id'] == RESOURCE + '#guibi-donguibogam')
        self.assertTrue(all('추가' in row['skos:scopeNote']['@value']
                            for row in guibi['statements']))

    def test_composition_selection_is_bounded_and_never_expands_aliases(self):
        for keys in (['wuling-shanghan'], ['wuling-shanghan'] * 2,
                     ['wuling-shanghan', RESOURCE + '#wuling-shanghan'],
                     ['wuling-shanghan', 'cinnamon-twig'], ['오령산', '五苓散']):
            with self.subTest(keys=keys), self.assertRaises(ValueError):
                self.tools.compare(keys)
        with self.assertRaises(ValueError):
            self.tools.pairs(['cinnamon-twig', 'cinnamon-bark', 'ginseng', 'poria', 'alisma'])
        result = self.tools.pairs(['cinnamon-twig', 'cinnamon-bark'], limit=100)
        self.assertFalse(any(match['formula']['@id'] == RESOURCE + '#wuling-shanghan'
                             for match in result['items']))

    def test_compare_and_pairs_reject_stale_evidence(self):
        payload = deepcopy(self.payload)
        row = next(n for n in payload['@graph'] if n.get('@type') == 'rdf:Statement'
                   and n['rdf:subject']['@id'] == RESOURCE + '#wuling-shanghan'
                   and n['rdf:object']['@id'] == RESOURCE + '#alisma')
        row['km:sourceLocator']['@value']['source_sha256'] = '0' * 64
        tools = ResearchTools(payload, Path('docs'))
        with self.assertRaisesRegex(ValueError, 'Source changed'):
            tools.compare(['wuling-shanghan', 'wuling-jinkui'])
        with self.assertRaisesRegex(ValueError, 'Source changed'):
            tools.pairs(['polyporus', 'alisma'], limit=100)


if __name__ == '__main__':
    unittest.main()
