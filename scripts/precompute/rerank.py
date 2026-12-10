"""Score every (question, chunk) pair of the golden set with the bge-reranker-base cross-encoder.

Writes public/data/rerank.json: one list of 30 scores per question, in chunk order. Chapter 7 uses
it to show the reranker's effect, alone and fused with hybrid retrieval. Runs in GitHub Actions.

    pip install sentence-transformers
    python scripts/precompute/rerank.py
"""

import json
from pathlib import Path

from sentence_transformers import CrossEncoder

ROOT = Path(__file__).resolve().parents[2]
MODEL = "BAAI/bge-reranker-base"


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def main() -> None:
    chunks = read_jsonl(ROOT / "data" / "chunks.jsonl")
    golden = read_jsonl(ROOT / "data" / "golden_set.jsonl")
    model = CrossEncoder(MODEL)
    scores = {}
    for q in golden:
        pairs = [(q["question"], c["text"]) for c in chunks]
        scores[q["id"]] = [round(float(s), 4) for s in model.predict(pairs)]
    out = ROOT / "public" / "data" / "rerank.json"
    out.write_text(json.dumps({"model": MODEL, "scores": scores}, separators=(",", ":")), encoding="utf-8")
    print(len(scores), "questions ->", out.relative_to(ROOT))


if __name__ == "__main__":
    main()
