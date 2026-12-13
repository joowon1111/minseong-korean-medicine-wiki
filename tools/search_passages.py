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
aliases = {}
REGISTRY = Path(__file__).resolve().parents[1] / "data/search-passage-aliases.json"


def passage_key(heading, text):
    return sha256((heading + "\n" + text).encode()).hexdigest()[:12]


def resolve_aliases(history, live, reserved):
    """Follow only reviewed, document-local replacements. None retires an ID."""
    targets = {}
    for old in history:
        if not re.fullmatch("[a-f0-9]{12}", old) or old in live or "ms-p-" + old in reserved:
            raise ValueError(f"Invalid or reused historical passage {old}")
        key, seen = old, set()
        while key in history:
            if key in seen:
                raise ValueError(f"Cyclic passage history at {key}")
            seen.add(key)
            key = history[key]
        if key is None:
            continue
        if key not in live or "ms-p-" + key in reserved:
            raise ValueError(f"Missing passage {key}. Review its replacement or retire it.")
        targets.setdefault(key, []).append(old)
    return targets


def on_pre_build(config):
    rows.clear()
    aliases.clear()
    aliases.update(json.loads(REGISTRY.read_text(encoding="utf-8")))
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
            # A rendered block can lack verified search offsets after an edit.
            # Keep it eligible only for an explicitly reviewed historical link.
            if not self.ident:
                self.blocks.append((self.pos, None, None, self.heading, text))
            return
        self.cursor = start + len(text)
        if not self.ident:
            self.blocks.append((self.pos, start, self.cursor, self.heading, text))


def on_page_content(html, page, config, files):
    url = "/" + unquote(page.url).lstrip("/")
    row = rows.get(url)
    if not row:
        return html
    parsed = Passages(html, row)
    chunks, locations, headings = [], [], {}
    last = 0
    # JavaScript string offsets count surrogate pairs twice.
    astral = [m.start() for m in re.finditer(r"[\U00010000-\U0010ffff]", row["text"])]
    def offset(i):
        return i + sum(p < i for p in astral)
    keys = [passage_key(h, t) for _, _, _, h, t in parsed.blocks]
    history = aliases.get(url, {})
    targets = resolve_aliases(history, set(keys), parsed.ids) if history else {}
    for key, (pos, start, end, heading, _) in zip(keys, parsed.blocks):
        ident = "ms-p-" + key
        if key in targets and keys.count(key) != 1:
            raise ValueError(f"Ambiguous passage in {url}")
        if ident in parsed.ids or (start is None and key not in targets):
            continue
        chunks.append(html[last:pos])
        if start is not None:
            parsed.ids.add(ident)
            chunks.append(f' id="{ident}"')
            section = headings.setdefault(heading, len(headings))
            locations.append([offset(start), offset(end), section, key])
        if key in targets:
            previous = " ".join("ms-p-" + k for k in targets[key])
            chunks.append(f' data-ms-previous="{previous}"')
        last = pos
    if locations:
        row.update(passages=locations, sections=list(headings))
    return "".join(chunks) + html[last:]


def on_post_page(output, page, config):
    row = rows.get("/" + unquote(page.url).lstrip("/"))
    if row and "passages" in row:
        ids = re.findall(r' id="ms-p-([a-f0-9]{12})"', output)
        if ids != [item[3] for item in row["passages"]]:
            raise ValueError(f"Search passage mismatch in {page.url}")
    url = "/" + unquote(page.url).lstrip("/")
    if url in aliases:
        actual = [key for group in re.findall(r' data-ms-previous="([^"]+)"', output)
                  for key in group.split()]
        history = aliases[url]
        expected = []
        for old in history:
            key = old
            while key in history:
                key = history[key]
            if key is not None:
                expected.append("ms-p-" + old)
        if sorted(actual) != sorted(expected):
            raise ValueError(f"Lost historical passage in {url}")
    return output


def on_post_build(config):
    path = Path(config.site_dir) / "assets/korean-search-index.json"
    payload = json.dumps(list(rows.values()), ensure_ascii=False, separators=(",", ":")).encode()
    path.write_bytes(payload)
    path.with_suffix(".json.gz").write_bytes(gzip.compress(payload, mtime=0))
    write_search_assets(path.parent, list(rows.values()))
