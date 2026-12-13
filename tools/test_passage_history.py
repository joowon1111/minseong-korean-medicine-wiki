import unittest
from types import SimpleNamespace
from unittest.mock import patch

import search_passages as sp
from check_passage_history import compare


class SharedPassageTests(unittest.TestCase):
    def render(self, html, text, history):
        row = {"text": text}
        page = SimpleNamespace(url="example/")
        with patch.dict(sp.rows, {"/example/": row}), patch.dict(sp.aliases, {"/example/": history}):
            result = sp.on_page_content(html, page, None, None)
            sp.on_post_page(result, page, None)
        return result, row

    def test_edits_move_heading_and_retirement(self):
        old = sp.passage_key("A", "Study 123")
        edited = sp.passage_key("A", "Revised study 123")
        renamed = sp.passage_key("B", "Revised study 123")
        history = {old: edited, edited: renamed}
        html = "<h2>B</h2><p>Different study 456</p><p>Revised study 123</p>"
        text = "Different study 456 Revised study 123"
        actual, row = self.render(html, text, history)
        self.assertIn(f'id="ms-p-{renamed}" data-ms-previous="ms-p-{old} ms-p-{edited}">Revised', actual)
        self.assertEqual(row, self.render(html, text, {})[1])
        history[renamed] = None
        actual, _ = self.render("<h2>B</h2><p>Different study 456</p>", text, history)
        self.assertNotIn("data-ms-previous", actual)

    def test_refuse_missing_ambiguous_cyclic_or_reused_targets(self):
        old, new = sp.passage_key("", "Before"), sp.passage_key("", "After")
        for html, history in [
            ("<p>Other</p>", {old: new}),
            ("<p>After</p><p>After</p>", {old: new}),
            ("<p>Other</p>", {old: new, new: old}),
            ("<p>Before</p>", {old: None}),
        ]:
            with self.subTest(html=html), self.assertRaises(ValueError):
                self.render(html, "Before After After Other", history)

    def test_rendered_only_alias_is_not_a_search_offset(self):
        old = sp.passage_key("", "Before")
        actual, row = self.render("<p>After</p>", "Other", {old: sp.passage_key("", "After")})
        self.assertIn(f'data-ms-previous="ms-p-{old}"', actual)
        self.assertNotIn("passages", row)

    def test_revision_requires_review_in_same_document(self):
        old = {"/a/": {"old"}, "/b/": {"old"}}
        new = {"/a/": {"new"}, "/b/": {"new"}}
        registry = {"/a/": {"old": "new"}}
        self.assertEqual(compare(old, new, {}, registry), [("/b/", "old")])
        registry["/b/"] = {"old": None}
        self.assertEqual(compare(old, new, {}, registry), [])
        with self.assertRaises(ValueError):
            compare(new, new, registry, {})
