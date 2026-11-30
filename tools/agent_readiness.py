"""Name Material's CSS toggles and expose their real panels at build time.

Keep theme HTML and native checkbox/label behavior intact. The reading-layout
script synchronizes the disclosure buttons after user and theme interactions.
Native details/summary and radio controls already expose their own state.
"""
from html import escape
from html.parser import HTMLParser
import re


class Controls(HTMLParser):
    def __init__(self, output):
        super().__init__(convert_charrefs=True)
        self.lines = [0]
        self.lines.extend(match.end() for match in re.finditer("\n", output))
        self.tags = []
        self.labels = []
        self.label = None
        self.feed(output)

    def handle_starttag(self, tag, attrs):
        row, column = self.getpos()
        node = {"tag": tag, "attrs": dict(attrs), "start": self.lines[row - 1] + column,
                "raw": self.get_starttag_text(), "text": []}
        self.tags.append(node)
        if tag == "label":
            self.labels.append(node)
            self.label = node

    def handle_endtag(self, tag):
        if tag == "label":
            self.label = None

    def handle_data(self, text):
        if self.label is not None:
            self.label["text"].append(text)


def attributes(raw, values):
    """Patch just the requested attributes, preserving unrelated theme markup."""
    for name, value in values.items():
        pattern = r'\s' + re.escape(name) + r'\s*=\s*(?:"[^"]*"|\x27[^\x27]*\x27)'
        raw = re.sub(pattern, "", raw, flags=re.I)
        raw = raw[:-1] + f' {name}="{escape(value, quote=True)}">'
    return raw


def enhance(output):
    parsed = Controls(output)
    toggles = {node["attrs"]["id"]: node for node in parsed.tags
               if node["tag"] == "input" and node["attrs"].get("type") == "checkbox"
               and "md-toggle" in node["attrs"].get("class", "").split()
               and node["attrs"].get("id")}
    names = {"__drawer": "사이트 메뉴", "__search": "사이트 검색", "__toc": "이 문서의 목차"}
    for label in parsed.labels:
        name = " ".join(" ".join(label["text"]).split())
        if name:
            names.setdefault(label["attrs"].get("for"), name)
    panels = {}
    changes = {}
    for node in parsed.tags:
        attrs = node["attrs"]
        classes = attrs.get("class", "").split()
        control = None
        if node["tag"] == "nav":
            if "md-nav--primary" in classes:
                control = "__drawer"
            elif "md-nav--secondary" in classes and "__toc" not in panels:
                control = "__toc"
            elif attrs.get("aria-labelledby", "").endswith("_label"):
                control = attrs["aria-labelledby"][:-6]
        elif node["tag"] == "div" and "md-search__inner" in classes:
            control = "__search"
        if control in toggles and control not in panels:
            panel_id = attrs.get("id") or control + "_panel"
            panels[control] = panel_id
            changes[node["start"]] = (node, {"id": panel_id})
    for control, node in toggles.items():
        if not node["attrs"].get("aria-label") and not node["attrs"].get("aria-labelledby"):
            changes[node["start"]] = (node, {"aria-label": names.get(control, "메뉴 펼치기")})
    for node in parsed.labels:
        attrs = node["attrs"]
        control = attrs.get("for")
        classes = attrs.get("class", "").split()
        # Exclude overlays and mobile back labels containing links.
        if control not in panels or not {"md-header__button", "md-nav__link"}.intersection(classes):
            continue
        # Material marks permanent section headings with an empty tabindex.
        if attrs.get("tabindex") == "":
            continue
        values = {"role": "button", "tabindex": "0", "aria-controls": panels[control],
                  "aria-expanded": "true" if "checked" in toggles[control]["attrs"] else "false",
                  "aria-label": names.get(control, "메뉴 펼치기"), "data-archive-toggle": control}
        changes[node["start"]] = (node, values)
    for start in sorted(changes, reverse=True):
        node, values = changes[start]
        output = output[:start] + attributes(node["raw"], values) + output[start + len(node["raw"]):]
    return output


def on_post_page(output, **kwargs):
    return enhance(output)
