#!/usr/bin/env python3
from pathlib import Path
import json
import gzip
from html.parser import HTMLParser
import logging
import re
import yaml
from urllib.parse import quote
from atomic_output import write_bytes

DOCS = Path("docs")
OUT = DOCS / "assets" / "korean-search-index.json"

ALIASES = {
    "비염": ["비염", "알레르기비염", "알레르기 비염", "코막힘", "코 막힘", "콧물", "재채기", "코가 막혀요"],
    "불면": ["불면", "불면증", "수면장애", "잠이 안 와요", "잠이안와요", "잠이 안와요", "자주 깨요", "새벽에 깨요"],
    "수면": ["수면", "잠", "숙면", "잠잘", "잠드는", "수면의 질"],
    "요통": ["요통", "허리통증", "허리 통증", "허리가 아파요", "허리가아파요", "허리 아픔"],
    "소화불량": ["소화불량", "소화 불량", "더부룩함", "체했어요", "명치 답답함", "속이 더부룩해요"],
    "녹용": ["녹용", "녹용보약", "녹용 보약"],
    "귀비탕": ["귀비탕"],
    "족삼리": ["족삼리", "ST36", "st36"],
}

CATEGORY_BOOSTS = {
    "conditions/": 20,
    "authority/conditions/": 18,
    "answer-guides/": 14,
    "research/": 10,
    "formulas/": 8,
    "herbs/": 8,
    "acupuncture/": 8,
    "acupoints/": 8,
}

def strip_frontmatter(text):
    if not text.startswith("---"):
        return {}, text
    parts = text.split("---", 2)
    if len(parts) < 3:
        return {}, text
    try:
        metadata = yaml.safe_load(parts[1]) or {}
        if not isinstance(metadata, dict):
            logging.warning("Search metadata is not a mapping; using heading fallback")
            metadata = {}
        return metadata, parts[2]
    except yaml.YAMLError:
        logging.warning("Invalid search YAML; using heading fallback")
        return {}, parts[2]

class VisibleText(HTMLParser):
    """Keep reader text; exclude hidden HTML without dropping nested content."""
    void = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        hidden = (any(value for _, value in self.stack) or tag in {"script", "style", "template"}
                  or "hidden" in attrs or attrs.get("aria-hidden") == "true")
        if tag not in self.void:
            self.stack.append((tag, hidden))
        self.parts.append(" ")

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break
        self.parts.append(" ")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.void:
            self.handle_endtag(tag)

    def handle_data(self, data):
        if not any(value for _, value in self.stack):
            self.parts.append(data)


def clean_markdown(body):
    # Machine metadata, editorial comments and hidden templates are not prose.
    body = re.sub(r"<!--.*?(?:-->|\Z)", " ", body, flags=re.S)
    body = re.sub(r"<(script|style|template)\b[^>]*>.*?(?:</\1\s*>|\Z)",
                  " ", body, flags=re.I | re.S)
    body = re.sub(r"```.*?```|~~~.*?~~~", " ", body, flags=re.S)
    body = re.sub(r"`([^`]*)`", r"\1", body)
    # Strip Markdown attribute lists before punctuation removal leaves their IDs.
    body = re.sub(r"\{[ \t]*[.#][^{}\n]*\}", " ", body)
    body = re.sub(r"!\[([^\]]*)\]\([^)]+\)", r"\1", body)
    body = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", body)
    visible = VisibleText()
    visible.feed(body)
    body = "".join(visible.parts)
    # Remove Markdown structure without changing research comparisons, negative
    # effects or confidence intervals in the snippets shown to readers.
    body = re.sub(r'(?m)^[ \t]*(?:!!!|\?\?\?\+?)[ \t]+[\w-]+(?:[ \t]+"([^"\n]*)")?[ \t]*$',
                  lambda match: match[1] or "", body)
    body = re.sub(r"(?m)^[ \t]{0,3}(?:#{1,6}[ \t]+|>[ \t]?|[-+*][ \t]+)", "", body)
    body = body.replace("|", " ")
    body = re.sub(r"(?m)^[ \t:=-]{3,}$", "", body)
    body = re.sub(r"\*\*|__|~~", "", body)
    body = re.sub(r"(?<!\w)[*_]([^*_\n]+)[*_](?!\w)", r"\1", body)
    return re.sub(r"\s+", " ", body).strip()

def title_from(fm, body, path):
    title = str(fm.get("title") or "").strip()
    if title:
        return title
    m = re.search(r"^#\s+(.+?)\s*$", body, re.M)
    return m.group(1).strip() if m else path.stem

def url_from(path):
    rel = path.relative_to(DOCS).as_posix()
    if rel == "index.md":
        return "/"
    if rel.endswith("/index.md"):
        return "/" + quote(rel[:-8], safe="/")
    return "/" + quote(rel[:-3], safe="/") + "/"

def path_boost(path):
    rel = path.relative_to(DOCS).as_posix()
    return max((score for prefix, score in CATEGORY_BOOSTS.items() if rel.startswith(prefix)), default=0)

def keyword_set(title, plain, fm):
    keys = set()
    for field in ("tags", "keywords"):
        values = fm.get(field, [])
        if isinstance(values, str):
            values = values.split(",")
        if isinstance(values, list):
            keys.update(x.strip() for x in values if isinstance(x, str) and x.strip())

    blob = f"{title} {plain}".lower()
    for canonical, vals in ALIASES.items():
        candidates = [canonical, *vals]
        if any(v.lower() in blob for v in candidates):
            keys.add(canonical)
            keys.update(vals)
    return sorted(keys)

def main():
    rows = []
    for p in sorted(DOCS.rglob("*.md")):
        if any(part in {"templates"} for part in p.parts):
            continue

        raw = p.read_text(encoding="utf-8-sig", errors="ignore")
        fm, body = strip_frontmatter(raw)
        title = title_from(fm, body, p)
        plain = clean_markdown(body)
        keys = keyword_set(title, plain, fm)
        # Deep study summaries exceed the body excerpt; all structure aliases remain searchable.
        if p.relative_to(DOCS).as_posix() == "learning/anatomy.md":
            deck = json.loads((DOCS / "assets/learning/anatomy.json").read_text())
            keys = sorted(set(keys) | {c["title"] for c in deck["cards"]} |
                          {alias for c in deck["cards"] for alias in c.get("aliases", [])})

        # Full visible prose is searchable, including the end of long articles.
        row = {
            "title": title,
            "url": url_from(p),
            "keywords": keys,
            "text": plain,
            "snippet": plain[:260],
            "boost": path_boost(p),
        }
        # Only explicitly authored whole queries promote a representative page.
        # General keyword matches and more specific questions keep normal ranking.
        primary = fm.get("search_primary_queries", [])
        if isinstance(primary, list):
            primary = sorted({q.strip() for q in primary if isinstance(q, str) and q.strip()})
            if primary:
                row["primary_queries"] = primary
        rows.append(row)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    write_bytes(OUT, payload)
    # Deterministic gzip can be decompressed in the search worker even on hosts
    # that serve static JSON without HTTP compression. The JSON remains a fallback.
    write_bytes(OUT.with_suffix(".json.gz"), gzip.compress(payload, mtime=0))
    catalog = [{key: value for key, value in row.items() if key != "text"} for row in rows]
    write_bytes(OUT.with_name(OUT.stem + "-catalog.json"),
                json.dumps(catalog, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    print(f"Korean search index: {len(rows)} documents -> {OUT}")

if __name__ == "__main__":
    main()
