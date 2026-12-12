import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from search_assets import write_search_assets


class SearchAssetsTests(unittest.TestCase):
    def test_split_preserves_prose_and_locations_with_deterministic_content_names(self):
        rows = [{"title": "한자 黃連", "url": "/herbs/coptis/", "text": "원문 😀 연구 42584167",
                 "snippet": "원문", "boost": 8, "keywords": ["황련"],
                 "primary_queries": ["황련 구성"],
                 "passages": [[0, 10, 0, "123456abcdef"]], "sections": ["원문"]},
                {"title": "둘", "url": "/two/", "text": "위치 정보 없는 문서"}]
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            write_search_assets(folder, rows)
            snapshot = {p.name: p.read_bytes() for p in folder.rglob("*.json*")}
            manifest = json.loads((folder / "korean-search-manifest.json").read_bytes())
            core = json.loads((folder / "korean-search" / manifest["core"]["file"]).read_bytes())
            self.assertNotIn("passages", core[0])
            self.assertEqual(core[0]["text"], rows[0]["text"])
            self.assertNotIn("locations", core[1])
            for doc in core:
                ref = doc.pop("locations", None)
                if ref:
                    doc.update(json.loads((folder / "korean-search" / ref["file"]).read_bytes()))
            self.assertEqual(core, rows)
            catalog = json.loads((folder / "korean-search" / manifest["catalog"]["file"]).read_bytes())
            self.assertTrue(all(not {"text", "locations", "passages", "sections"} & row.keys() for row in catalog))
            write_search_assets(folder, rows)
            self.assertEqual(snapshot, {p.name: p.read_bytes() for p in folder.rglob("*.json*")})
            for path in (folder / "korean-search").glob("*.gz"):
                self.assertEqual(gzip.decompress(path.read_bytes()), path.with_suffix("").read_bytes())
            rows[0]["text"] += " 갱신"
            write_search_assets(folder, rows)
            changed = json.loads((folder / "korean-search-manifest.json").read_bytes())
            self.assertNotEqual(manifest["core"], changed["core"])
            self.assertEqual(manifest["catalog"], changed["catalog"])
            self.assertFalse((folder / "korean-search" / manifest["core"]["file"]).exists())
