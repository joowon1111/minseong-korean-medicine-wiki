"""Fail closed when the pinned vendor implementation changes."""
import unittest
from mkdocs.exceptions import PluginError
from lazy_search import defer_index, INDEX_REQUEST, SUPPORTED_VERSION


class LazySearchTests(unittest.TestCase):
    def test_theme_upgrade_requires_review(self):
        with self.assertRaises(PluginError):
            defer_index(INDEX_REQUEST, "different-version")

    def test_missing_or_ambiguous_fetch_requires_review(self):
        for source in ("changed vendor implementation", INDEX_REQUEST * 2):
            with self.assertRaises(PluginError):
                defer_index(source, SUPPORTED_VERSION)
