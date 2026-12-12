"""Verify deployed full-text, compressed and preview indexes against public source."""
import argparse
from hashlib import sha256
import gzip
import json
import re
from urllib.parse import unquote
from pathlib import Path

from build_korean_search_index import clean_markdown, strip_frontmatter, url_from


def audit(folder):
    full = folder / 'korean-search-index.json'
    compressed = full.with_suffix('.json.gz')
    if gzip.decompress(compressed.read_bytes()) != full.read_bytes():
        raise ValueError('Compressed search index differs from ordinary JSON')
    rows = json.loads(full.read_text())
    catalog = json.loads(full.with_name('korean-search-index-catalog.json').read_text())
    expected_catalog = [{key: value for key, value in row.items() if key not in ('text', 'passages', 'sections')} for row in rows]
    if catalog != expected_catalog:
        raise ValueError('Preview catalog identity or metadata differs from full index')
    by_url = {row['url']: row for row in rows}
    if len(by_url) != len(rows):
        raise ValueError('Duplicate search URL')
    expected = {}
    for file in Path('docs').rglob('*.md'):
        if 'templates' in file.parts:
            continue
        _, body = strip_frontmatter(file.read_text(encoding='utf-8-sig', errors='ignore'))
        expected[url_from(file)] = clean_markdown(body)
    if set(expected) != set(by_url):
        raise ValueError('Search index must cover current public source documents exactly once')
    anchors = 0
    for url, text in expected.items():
        row = by_url[url]
        if folder.name == "assets" and folder.parent.name == "site" and row.get("passages"):
            page = folder.parent / unquote(url).strip("/") / "index.html"
            ids = re.findall(r' id="ms-p-([a-f0-9]{12})"', page.read_text(encoding="utf-8"))
            if len(set(ids)) != len(ids) or ids != [item[3] for item in row["passages"]]:
                raise ValueError(f"Broken or duplicate passage anchor: {url}")
            anchors += len(ids)
        if by_url[url]['text'] != text:
            raise ValueError(f'Incomplete or stale full text: {url}')
    if folder.name == "assets" and folder.parent.name == "site":
        if not anchors:
            raise ValueError("No rendered passage anchors")
        print(f"Verified {anchors} search passage anchors")
    manifest_path = folder / 'korean-search-manifest.json'
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text())
        def read_asset(ref):
            if not re.fullmatch(r'(core|catalog|passages)-[a-f0-9]{64}\.json', ref['file']):
                raise ValueError('Invalid search asset path')
            path = folder / 'korean-search' / ref['file']
            payload = path.read_bytes()
            digest = sha256(payload).hexdigest()
            if ref['sha256'] != digest or not path.name.endswith('-' + digest + '.json'):
                raise ValueError('Search asset content hash mismatch')
            if gzip.decompress(path.with_suffix('.json.gz').read_bytes()) != payload:
                raise ValueError('Compressed search asset mismatch')
            return json.loads(payload)
        if manifest['version'] != 1 or read_asset(manifest['catalog']) != catalog:
            raise ValueError('Search manifest/catalog mismatch')
        reconstructed = []
        for doc in read_asset(manifest['core']):
            ref = doc.pop('locations', None)
            if ref:
                doc.update(read_asset(ref))
            reconstructed.append(doc)
        if reconstructed != rows:
            raise ValueError('Split search index changes prose, ranking metadata or locations')
        print('Verified hashed prose, catalog and all on-demand passage assets')
    return len(rows), sum(len(text) > 5000 for text in expected.values())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=Path('site/assets'))
    args = parser.parse_args()
    count, long = audit(args.assets_dir)
    print(f'Full-text search: {count} documents, {long} over 5000 characters; complete prose and matching compressed/catalog assets')
