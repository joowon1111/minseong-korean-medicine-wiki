"""Write content-addressed search prose and on-demand document locations."""
import gzip
import json
from hashlib import sha256


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def write_search_assets(folder, rows):
    target = folder / "korean-search"
    target.mkdir(exist_ok=True)
    # Build output is disposable. Remove obsolete generations on incremental builds.
    for file in target.glob("*.json*"):
        file.unlink()

    def asset(kind, value):
        payload = encode(value)
        digest = sha256(payload).hexdigest()
        name = f"{kind}-{digest}.json"
        (target / name).write_bytes(payload)
        (target / (name + ".gz")).write_bytes(gzip.compress(payload, mtime=0))
        return {"file": name, "sha256": digest}

    core, catalog = [], []
    for row in rows:
        doc = {key: value for key, value in row.items() if key not in ("passages", "sections")}
        catalog.append({key: value for key, value in doc.items() if key != "text"})
        if row.get("passages"):
            doc["locations"] = asset("passages", {"passages": row["passages"], "sections": row["sections"]})
        core.append(doc)
    manifest = {"version": 1, "core": asset("core", core), "catalog": asset("catalog", catalog)}
    (folder / "korean-search-manifest.json").write_bytes(encode(manifest))
