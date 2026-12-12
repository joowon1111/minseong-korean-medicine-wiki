"""Attach verified rendered block locations only to the built full index."""
import gzip
import json
import re
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote
from search_assets import write_search_assets

rows = {}


def on_pre_build(config):
    rows.clear()
    path = Path(config.docs_dir) / "assets/korean-search-index.json"
    for row in json.loads(path.read_text(encoding="utf-8")):
        rows[unquote(row["url"])] = row


class Passages(HTMLParser):
    def __init__(self, html, row):
        super().__init__()
        self.source = row["text"]
        self.lines = [0] + [m.end() for m in re.finditer("\n", html)]
        self.blocks = []
        self.ids = set()
        self.cursor = 0
        self.heading = ""
        self.tag = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        ident = dict(attrs).get("id")
        if ident:
            self.ids.add(ident)
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "td", "th", "dt", "dd"):
            self.tag = tag
            self.parts = []
            self.ident = ident
            line, col = self.getpos()
            self.pos = self.lines[line - 1] + col + len(tag) + 1

    def handle_data(self, data):
        if self.tag:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag != self.tag:
            return
        self.tag = None
        text = " ".join("".join(self.parts).split())
        if tag.startswith("h"):
            self.heading = text.rstrip("¶").strip()
            return
        if len(text) < 2:
            return
        start = self.source.find(text, self.cursor)
        if start < 0:
            return
        self.cursor = start + len(text)
        if not self.ident:
            self.blocks.append((self.pos, start, self.cursor, self.heading, text))


def on_page_content(html, page, config, files):
    row = rows.get("/" + unquote(page.url).lstrip("/"))
    if not row:
        return html
    parsed = Passages(html, row)
    chunks, locations, headings = [], [], {}
    last = 0
    # JavaScript string offsets count surrogate pairs twice.
    astral = [m.start() for m in re.finditer(r"[\U00010000-\U0010ffff]", row["text"])]
    def offset(i):
        return i + sum(p < i for p in astral)
    for pos, start, end, heading, text in parsed.blocks:
        key = sha256((heading + "\n" + text).encode()).hexdigest()[:12]
        ident = "ms-p-" + key
        if ident in parsed.ids:
            continue
        parsed.ids.add(ident)
        chunks.extend((html[last:pos], f' id="{ident}"'))
        last = pos
        locations.append([offset(start), offset(end), headings.setdefault(heading, len(headings)), key])
    if locations:
        row.update(passages=locations, sections=list(headings))
    return "".join(chunks) + html[last:]


def on_post_page(output, page, config):
    row = rows.get("/" + unquote(page.url).lstrip("/"))
    if row and "passages" in row:
        ids = re.findall(r' id="ms-p-([a-f0-9]{12})"', output)
        if ids != [item[3] for item in row["passages"]]:
            raise ValueError(f"Search passage mismatch in {page.url}")
    return output


def on_post_build(config):
    path = Path(config.site_dir) / "assets/korean-search-index.json"
    payload = json.dumps(list(rows.values()), ensure_ascii=False, separators=(",", ":")).encode()
    path.write_bytes(payload)
    path.with_suffix(".json.gz").write_bytes(gzip.compress(payload, mtime=0))
    write_search_assets(path.parent, list(rows.values()))
