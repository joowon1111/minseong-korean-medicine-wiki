"""Fail closed when the pinned vendor implementation changes."""
import unittest
from mkdocs.exceptions import PluginError
from lazy_search import defer_index, INDEX_REQUEST, SUPPORTED_VERSION, TRACKING_CALLBACK, PASSAGE_GUARD


class LazySearchTests(unittest.TestCase):
    def test_theme_upgrade_requires_review(self):
        with self.assertRaises(PluginError):
            defer_index(INDEX_REQUEST, "different-version")

    def test_missing_or_ambiguous_fetch_requires_review(self):
        for source in ("changed vendor implementation", INDEX_REQUEST * 2):
            with self.assertRaises(PluginError):
                defer_index(source, SUPPORTED_VERSION)

    def test_tracking_guard_requires_exactly_one_callback(self):
        for count in (0, 2):
            with self.assertRaises(PluginError):
                defer_index(INDEX_REQUEST + TRACKING_CALLBACK * count, SUPPORTED_VERSION)
        result = defer_index(INDEX_REQUEST + TRACKING_CALLBACK, SUPPORTED_VERSION)
        self.assertIn(PASSAGE_GUARD + TRACKING_CALLBACK, result)
