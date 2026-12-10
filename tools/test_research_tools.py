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


if __name__ == '__main__':
    unittest.main()
