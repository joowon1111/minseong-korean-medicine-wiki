"""Defer Material's full-text index until search opens or a highlight is requested.

The Korean panel already loads its own index on a query. Material 9.7.0 also
eagerly loads the much larger fallback index on every HTTP page. Retain that
fallback, including deep-linked highlights. Preserve verified passage links
when the theme tracks headings during scrolling.
Review this guarded transformation when upgrading the pinned theme version.
"""
import hashlib
from importlib.metadata import version
from pathlib import Path
import re

import material
from mkdocs.exceptions import PluginError
from mkdocs.structure.files import File


SUPPORTED_VERSION = "9.7.0"
INDEX_REQUEST = 'ze(new URL("search/search_index.json",Or.base))'
TRACKING_CALLBACK = 'let c=we(),p=a[a.length-1];if(p&&p.length){let[l]=p,{hash:f}=new URL(l.href);'
PASSAGE_GUARD = (r'if(/^#ms-p-[a-f0-9]{12}$/.test(location.hash)&&'
                 'document.getElementById(location.hash.slice(1)))return;')
_bundle = None


def defer_index(source, theme_version):
    if theme_version != SUPPORTED_VERSION or source.count(INDEX_REQUEST) != 1:
        raise PluginError("Review lazy_search.py against the installed Material search implementation")
    # Reuse the theme's checkbox observable and first-activation gate. Sharing
    # the result avoids duplicate requests by the search and highlight readers.
    gated = ('L($(Boolean(new URL(location.href).searchParams.get("h"))),Je("search"))'
             '.pipe(Re(Boolean),b(()=>' + INDEX_REQUEST + '),Z(1))')
    source = source.replace(INDEX_REQUEST, gated)
    # Scope the guard to Material's automatic TOC writes. A deliberate link
    # to a heading changes the hash and resumes normal tracking immediately.
    if source.count(TRACKING_CALLBACK) != 1:
        raise PluginError("Review Material navigation.tracking before updating passage handling")
    source = source.replace(TRACKING_CALLBACK, PASSAGE_GUARD + TRACKING_CALLBACK)
    # The upstream map describes the unmodified bundle, not this derived file.
    return re.sub(r'(?m)^//# sourceMappingURL=.*(?:\n|$)', '', source)


def on_config(config):
    global _bundle
    folder = Path(material.__file__).parent / "templates/assets/javascripts"
    sources = list(folder.glob("bundle.*.min.js"))
    if len(sources) != 1:
        raise PluginError("Expected one Material browser bundle")
    source = sources[0]
    content = defer_index(source.read_text(encoding="utf-8"), version("mkdocs-material"))
    digest = hashlib.sha256(content.encode()).hexdigest()[:16]
    target = f"assets/javascripts/bundle.archive-search-{digest}.min.js"
    _bundle = (target, content)
    config["extra"]["archive_search"] = {
        "original": "assets/javascripts/" + source.name, "bundle": target}
    return config


def on_files(files, config):
    if _bundle is None:
        raise PluginError("Search bundle must be configured before collecting files")
    path, content = _bundle
    files.append(File.generated(config, path, content=content))
    return files
