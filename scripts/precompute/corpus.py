"""Write the 30 handbook chunks with their full text to public/data/corpus.json for the retrieval widgets.

    python scripts/precompute/corpus.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main() -> None:
    rows = [json.loads(l) for l in (ROOT / "data" / "chunks.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    out = [
        {
            "id": r["chunk_id"],
            "section": f"{r['bab']} | {r['section']}" if r["section"] else r["bab"] or "Kata pengantar",
            "pages": [r["page_start"], r["page_end"]],
            "text": r["text"],
        }
        for r in rows
    ]
    path = ROOT / "public" / "data" / "corpus.json"
    path.write_text(json.dumps({"chunks": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(out), "chunks ->", path.relative_to(ROOT))


if __name__ == "__main__":
    main()
