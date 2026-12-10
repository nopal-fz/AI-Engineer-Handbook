"""Embed the handbook chunks and the golden-set questions with multilingual-e5-small.

Writes public/data/embeddings.json, used by the Chapter 3 widgets:
- chunk vectors ("passage: " prefix) and question vectors ("query: " prefix),
- question vectors without the prefix, to show what the prefix is worth,
- a 2-D PCA projection fitted on the chunk vectors, with its explained variance,
- hit@1 and hit@3 over the answerable questions, with and without the query prefix.

Runs in GitHub Actions (.github/workflows/precompute.yml) because it downloads the model.

    pip install sentence-transformers numpy
    python scripts/precompute/embed.py
"""

import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

ROOT = Path(__file__).resolve().parents[2]
MODEL = "intfloat/multilingual-e5-small"
OUT = ROOT / "public" / "data" / "embeddings.json"


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def section_key(chunk: dict) -> str:
    return f"{chunk['bab']} | {chunk['section']}" if chunk["section"] else chunk["bab"] or "Kata pengantar"


def hits(query_vecs: np.ndarray, chunk_vecs: np.ndarray, keys: list[str], gold: list[list[str]], k: int) -> float:
    scores = query_vecs @ chunk_vecs.T
    top = np.argsort(-scores, axis=1)[:, :k]
    return float(np.mean([any(keys[j] in g for j in row) for row, g in zip(top, gold)]))


def r(vec: np.ndarray) -> list[float]:
    return [round(float(x), 3) for x in vec]


def write_variants(model: SentenceTransformer) -> None:
    """Embed the hand-written query variants for Chapter 6. A HyDE text is a fake passage, so it gets "passage: "."""
    src = json.loads((ROOT / "data" / "query_variants.json").read_text(encoding="utf-8"))
    out = []
    for q in src["queries"]:
        entry = {"id": q["id"], "variants": []}
        for kind in ("rewrite", "stepback", "hyde"):
            if kind in q:
                prefix = "passage: " if kind == "hyde" else "query: "
                vec = model.encode([prefix + q[kind]], normalize_embeddings=True)[0]
                entry["variants"].append({"kind": kind, "text": q[kind], "vec": r(vec)})
        for kind in ("multi", "decompose"):
            for text in q.get(kind, []):
                vec = model.encode(["query: " + text], normalize_embeddings=True)[0]
                entry["variants"].append({"kind": kind, "text": text, "vec": r(vec)})
        out.append(entry)
    path = ROOT / "public" / "data" / "query-variants.json"
    path.write_text(json.dumps({"note": src["note"], "queries": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> None:
    chunks = read_jsonl(ROOT / "data" / "chunks.jsonl")
    golden = read_jsonl(ROOT / "data" / "golden_set.jsonl")
    model = SentenceTransformer(MODEL)

    chunk_vecs = model.encode([f"passage: {c['text']}" for c in chunks], normalize_embeddings=True)
    q_vecs = model.encode([f"query: {q['question']}" for q in golden], normalize_embeddings=True)
    q_raw = model.encode([q["question"] for q in golden], normalize_embeddings=True)

    keys = [section_key(c) for c in chunks]
    answerable = [i for i, q in enumerate(golden) if q["answerable"]]
    gold = [golden[i]["gold_sections"] for i in answerable]
    metrics = {
        "n_answerable": len(answerable),
        "with_prefix": {k: hits(q_vecs[answerable], chunk_vecs, keys, gold, n) for k, n in (("hit@1", 1), ("hit@3", 3))},
        "without_prefix": {k: hits(q_raw[answerable], chunk_vecs, keys, gold, n) for k, n in (("hit@1", 1), ("hit@3", 3))},
    }

    mean = chunk_vecs.mean(axis=0)
    _, s, vt = np.linalg.svd(chunk_vecs - mean, full_matrices=False)
    components = vt[:2]
    explained = (s**2 / np.sum(s**2))[:2]
    project = lambda v: (v - mean) @ components.T

    data = {
        "model": MODEL,
        "dim": int(chunk_vecs.shape[1]),
        "pca": {"explained_variance": [round(float(x), 4) for x in explained]},
        "metrics": metrics,
        "chunks": [
            {
                "id": c["chunk_id"],
                "section": keys[i],
                "pages": [c["page_start"], c["page_end"]],
                "chars": len(c["text"]),
                "preview": " ".join(c["text"].split())[:220],
                "xy": r(project(chunk_vecs[i])),
                "vec": r(chunk_vecs[i]),
            }
            for i, c in enumerate(chunks)
        ],
        "queries": [
            {
                "id": q["id"],
                "question": q["question"],
                "style": q["style"],
                "answerable": q["answerable"],
                "gold": q["gold_sections"],
                "xy": r(project(q_vecs[i])),
                "vec": r(q_vecs[i]),
                **({"vec_noprefix": r(q_raw[i])} if q["answerable"] else {}),
            }
            for i, q in enumerate(golden)
        ],
    }
    write_variants(model)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"bytes": OUT.stat().st_size, "pca": data["pca"], **metrics}, indent=2))


if __name__ == "__main__":
    main()
