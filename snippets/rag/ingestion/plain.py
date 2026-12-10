"""Baca PDF per halaman dengan PyMuPDF, lalu bersihkan nomor halaman dan baris yang terputus."""

import re

import pymupdf

HEADING = re.compile(r"^(BAB\s+[IVXLC]+\b|[A-Z]\.\s+\S)")
LIST_ITEM = re.compile(r"^([a-z]\.|\d+(\.\d+)+\.?|\d+[.)]|\(\d+\)|[-•])\s+\S")
SENTENCE_END = re.compile(r"[.:;?!]$")
BARE_MARKER = re.compile(r"^([A-Z]\.|BAB\s+[IVXLC]+)$")  # "D." yang terpisah dari judulnya


def load_pages(path: str) -> list[dict]:
    """Satu dict per halaman, dengan nomor halaman PDF (mulai dari 1) sebagai metadata."""
    with pymupdf.open(path) as doc:
        return [{"page": i + 1, "text": page.get_text()} for i, page in enumerate(doc)]


def clean(text: str) -> str:
    lines = [l.strip() for l in text.splitlines()]
    lines = [l for l in lines if l and not l.isdigit()]  # baris kosong dan nomor halaman
    out: list[str] = []
    for line in lines:
        if out and BARE_MARKER.match(out[-1]):
            out[-1] = f"{out[-1]} {line}"  # satukan lagi "D." dengan "Beban dan Masa Studi"
            continue
        starts_block = HEADING.match(line) or LIST_ITEM.match(line)
        if out and not starts_block and not SENTENCE_END.search(out[-1]) and not HEADING.match(out[-1]):
            out[-1] = f"{out[-1]} {line}"  # sambung baris yang terputus di tengah kalimat
        else:
            out.append(line)
    return "\n".join(out)


if __name__ == "__main__":
    pages = load_pages("data/pedoman-akademik-unesa-2024.pdf")
    print(clean(pages[4]["text"])[:500])
