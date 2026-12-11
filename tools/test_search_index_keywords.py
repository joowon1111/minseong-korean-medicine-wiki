"""Keep explicitly authored patient search terms in the generated index."""
from pathlib import Path
import unittest
import json
import gzip
from tempfile import TemporaryDirectory
from unittest.mock import patch
import build_korean_search_index as indexer

from build_korean_search_index import clean_markdown, keyword_set, strip_frontmatter


class AuthoredKeywordsTests(unittest.TestCase):
    def test_search_text_strips_heading_and_link_attributes(self):
        self.assertEqual(clean_markdown('# 약재 {#1}\n[곡아](grain.md){#grain-enzymes .card}\n설명'),
                         '약재 곡아 설명')

    def test_search_text_preserves_ordinary_braced_content(self):
        self.assertEqual(clean_markdown('용량 {1, 2}와 원문 {참고}'), '용량 {1, 2}와 원문 {참고}')

    def test_keywords_only_facial_palsy_metadata_remains_searchable(self):
        path = Path(__file__).resolve().parents[1] / "docs/conditions/facial-palsy.md"
        fm, _ = strip_frontmatter(path.read_text(encoding="utf-8-sig"))
        # The term may exist only in metadata; neither tags nor body may supply it.
        keys = keyword_set("말초성 안면마비", "", {"keywords": fm["keywords"]})
        self.assertIn("구안와사", keys)
        for term in fm["keywords"]:
            self.assertIn(term, keys)

    def test_mixed_fields_trim_deduplicate_and_ignore_empty_values(self):
        keys = keyword_set("", "", {"tags": [" 안면마비 ", None, ""],
                                     "keywords": "구안와사, 안면마비, "})
        self.assertEqual(keys, ["구안와사", "안면마비"])

    def test_long_anatomy_guide_indexes_every_structure_alias(self):
        root = Path(__file__).resolve().parents[1]
        guide = (root / 'docs/learning/anatomy.md').read_text()
        raw_deck = (root / 'docs/assets/learning/anatomy.json').read_text()
        deck = json.loads(raw_deck)
        with TemporaryDirectory() as folder:
            docs = Path(folder)
            (docs / 'learning').mkdir()
            (docs / 'assets/learning').mkdir(parents=True)
            (docs / 'learning/anatomy.md').write_text(guide)
            (docs / 'assets/learning/anatomy.json').write_text(raw_deck)
            (docs / 'ordinary.md').write_text('# Ordinary page')
            output = docs / 'index.json'
            with patch.object(indexer, 'DOCS', docs), patch.object(indexer, 'OUT', output):
                indexer.main()
            rows = json.loads(output.read_text())
            row = next(r for r in rows if r['url'] == '/learning/anatomy/')
            for c in deck['cards']:
                self.assertTrue(set(c['aliases']).issubset(row['keywords']), c['id'])
            self.assertIn('Pulmonary vein', row['text'])
            self.assertIn('Pulmonary vein', row['keywords'])
            ordinary = next(r for r in rows if r['url'] == '/ordinary/')
            self.assertNotIn('Pulmonary vein', ordinary['keywords'])

    def test_full_prose_catalog_and_reproducible_compression(self):
        with TemporaryDirectory() as folder:
            docs = Path(folder)
            (docs / 'long.md').write_text('# 긴 문서\n' + '앞부분 설명 ' * 1000 +
                '\n## 후반부 출전\n후반고유검색어와 실제 임상 비교')
            output = docs / 'index.json'
            with patch.object(indexer, 'DOCS', docs), patch.object(indexer, 'OUT', output):
                indexer.main()
                compressed = output.with_suffix('.json.gz').read_bytes()
                indexer.main()
            self.assertEqual(gzip.decompress(compressed), output.read_bytes())
            self.assertEqual(compressed, output.with_suffix('.json.gz').read_bytes())
            row, = json.loads(output.read_text())
            self.assertIn('후반고유검색어', row['text'])
            self.assertNotIn('후반고유검색어', row['snippet'])
            catalog, = json.loads(output.with_name('index-catalog.json').read_text())
            self.assertNotIn('text', catalog)
            self.assertEqual(catalog['url'], row['url'])
            self.assertEqual(catalog['snippet'], row['snippet'])

    def test_hidden_metadata_and_code_never_become_searchable_prose(self):
        text = clean_markdown('공개 본문 <!-- 숨긴주석 -->'
            '<script type="application/ld+json">{"name":"숨긴메타"}</script>'
            '<div hidden><p>숨긴요소</p><div>숨긴중첩</div></div>'
            '<p aria-hidden="true">숨긴장식</p><template>숨긴양식</template>'
            '\n~~~python\n숨긴코드\n~~~\n다음 공개 본문')
        self.assertNotIn('숨긴', text)
        self.assertIn('공개 본문', text)
        self.assertIn('다음 공개 본문', text)

    def test_clinical_result_symbols_survive_display_excerpt_cleanup(self):
        text = 'p > 0.05, p=0.03, -1.4%p, 95% CI -2.4~-0.38'
        self.assertEqual(clean_markdown('## **연구 결과**\n' + text), '연구 결과 ' + text)
        self.assertEqual(clean_markdown('!!! info "출전"\n    실제 내용'), '출전 실제 내용')
        self.assertEqual(clean_markdown('| 결과 | 비교 |\n| --- | --- |\n| -1.4%p | p > 0.05 |'),
                         '결과 비교 -1.4%p p > 0.05')

    def test_unrelated_document_does_not_inherit_other_page_keywords(self):
        self.assertNotIn("구안와사", keyword_set("요통", "허리가 아파요", {}))


if __name__ == "__main__":
    unittest.main()
