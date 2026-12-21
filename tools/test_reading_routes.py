"""Regression coverage for the seasonal and standard-point reading paths."""
import unittest
from pathlib import Path
from types import SimpleNamespace

import reading_routes as rr


class ReadingRoutes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1] / 'docs'
        cls.items, cls.pairs = rr.routes(cls.root)

    def test_routes(self):
        pages = {p for pair in self.pairs for p in pair}
        self.assertEqual(24, sum(p.startswith(rr.TERMS) for p in pages))
        self.assertEqual(361, sum(p.startswith(rr.POINTS) and 'ex-hn' not in p for p in pages))
        paths = set()
        previous = getattr(rr, 'additions', {})
        self.addCleanup(setattr, rr, 'additions', previous)
        rr.additions = self.items
        for path in pages:
            page = SimpleNamespace(file=SimpleNamespace(src_uri=path))
            text = (self.root / path).read_text(encoding='utf-8-sig')
            rendered = rr.on_page_markdown(text, page, {}, None)
            paths.update((path, d) for d, _ in rr.links(path, rendered))
            for dst, anchor in self.items.get(path, {}):
                if anchor:
                    self.assertIn('{#' + anchor + '}', (self.root / dst).read_text())
        self.assertFalse(self.pairs - paths)
        self.assertFalse({(b, a) for a, b in self.pairs} - paths)

    def test_citations(self):
        refs = self.items['classics/donguibogam/original.md']
        self.assertEqual(69, sum(h.startswith('material-') for _, h in refs))
        self.assertIn((rr.TERMS + 'dongji.md', 'chixiaodou'), refs)
        formulas = {(p, h) for group in self.items.values()
                    for (p, h), (kind, _) in group.items()
                    if h.startswith('formula-') and kind == '절기별 처방 해설'}
        self.assertEqual(46, len(formulas))

    def test_editorial_links(self):
        for i, name in enumerate(('cinnamon-twig', 'cinnamon-bark', 'jujube-fruit'), 1):
            path = f'herbs/{name}.md'
            self.assertIn(f'sohan.md#material-{i}', (self.root / path).read_text())
            self.assertNotIn(rr.TERMS + 'sohan.md', {p for p, _ in self.items.get(path, {})})
        for code, src in [('bl35', 'acupuncture-integrated/points-for-urinary.md'),
                          ('st29', 'conditions/polycystic-ovary-syndrome.md')]:
            self.assertIn(f'{code}.md#{code}-study', (self.root / src).read_text())
            self.assertIn(rr.STUDIES[code], (self.root / rr.POINTS / (code + '.md')).read_text())
