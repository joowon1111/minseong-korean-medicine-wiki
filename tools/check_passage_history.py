"""Compare built indexes, never infer identity from position or similar words.

After mkdocs build, run python tools/check_passage_history.py <base-sha> --show
locally. Append old key -> confirmed current key under the decoded page URL
in data/search-passage-aliases.json. Use null for deletion or uncertain
identity. Keep prior edges to support multiple revisions.
"""
from contextlib import contextmanager
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote

from search_passages import REGISTRY

INDEX = Path("site/assets/korean-search-index.json")


def keys(path):
    rows = json.loads(path.read_text(encoding="utf-8"))
    return {unquote(row["url"]): {p[3] for p in row.get("passages", [])} for row in rows}


def compare(before, after, previous, registry):
    for url, entries in previous.items():
        if not entries.items() <= registry.get(url, {}).items():
            raise ValueError("Keep historical passage entries. Append revisions instead.")
    return sorted((url, key) for url, ids in before.items()
                  for key in ids - after.get(url, set()) - registry.get(url, {}).keys())


@contextmanager
def baseline(commit):
    # Reproduce the published anchors, including Markdown transformations
    # and UTF-16 offsets. Source-only parsing gives false positives.
    with TemporaryDirectory() as folder:
        root = Path(folder) / "base"
        subprocess.run(["git", "worktree", "add", "-q", "--detach", root, commit], check=True)
        try:
            for args in (["tools/build_korean_search_index.py"], ["tools/build_ai_knowledge_layer.py"],
                         ["tools/build_archive_tools.py"], ["-m", "mkdocs", "build"]):
                subprocess.run([sys.executable, *args], cwd=root, check=True,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            yield root
        finally:
            subprocess.run(["git", "worktree", "remove", "--force", root], check=True)


def check(base, show=False):
    commit = subprocess.check_output(
        ["git", "rev-parse", "--verify", "--end-of-options", base + "^{commit}"], text=True).strip()
    with baseline(commit) as root:
        old = root / REGISTRY.relative_to(Path.cwd())
        previous = json.loads(old.read_text(encoding="utf-8")) if old.exists() else {}
        missing = compare(keys(root / INDEX), keys(INDEX), previous,
                          json.loads(REGISTRY.read_text(encoding="utf-8")))
    if show:
        for url, key in missing:
            print(url + "#ms-p-" + key)
    if missing:
        raise ValueError("Review missing passage links locally with tools/check_passage_history.py")


if __name__ == "__main__":
    check(sys.argv[1], "--show" in sys.argv)
