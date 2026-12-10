"""Run four PDF parsers on two pages of the handbook and save what each returns.

Page 5 is ordinary prose; page 20 holds the degree table. Output:
- lib/parse-compare.json: the text each parser returns (cut to MAX_CHARS) and pdfplumber's table rows,
- public/data/parse/page-XX.png: the page as an image, for side-by-side reading.

pymupdf4llm may OCR a page it cannot read as text; it needs Tesseract for that.

    pip install pymupdf pymupdf4llm pdfplumber
    python scripts/precompute/parse_compare.py
"""

import json
from pathlib import Path

import pdfplumber
import pymupdf
import pymupdf4llm

ROOT = Path(__file__).resolve().parents[2]
PDF = ROOT / "data" / "pedoman-akademik-unesa-2024.pdf"
PAGES = {5: "Teks biasa (bagian D sampai F)", 20: "Tabel gelar"}
MAX_CHARS = 2200


def main() -> None:
    doc = pymupdf.open(PDF)
    out = {"source": "Pedoman Administrasi Akademik dan Kelulusan UNESA 2024", "pages": []}
    (ROOT / "public" / "data" / "parse").mkdir(parents=True, exist_ok=True)
    with pdfplumber.open(PDF) as plumber:
        for number, label in PAGES.items():
            i = number - 1
            image = f"/data/parse/page-{number:02d}.png"
            doc[i].get_pixmap(dpi=80).save(ROOT / "public" / image.lstrip("/"))
            tables = plumber.pages[i].extract_tables()
            out["pages"].append(
                {
                    "page": number,
                    "label": label,
                    "image": image,
                    "outputs": {
                        "pymupdf": doc[i].get_text()[:MAX_CHARS],
                        "pdfplumber": (plumber.pages[i].extract_text() or "")[:MAX_CHARS],
                        "pymupdf4llm": pymupdf4llm.to_markdown(str(PDF), pages=[i], show_progress=False)[:MAX_CHARS],
                    },
                    "table": [[cell if cell is not None else "" for cell in row] for row in tables[0][:12]] if tables else None,
                }
            )
    (ROOT / "lib" / "parse-compare.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print({p["page"]: {k: len(v) for k, v in p["outputs"].items()} for p in out["pages"]})


if __name__ == "__main__":
    main()
