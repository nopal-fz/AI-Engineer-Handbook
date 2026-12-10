"""Dua strategi chunking tanpa framework: recursive dan per bagian (structure-aware)."""

import re

SEPARATORS = ["\n\n", "\n", ". ", " ", ""]
HEADING = re.compile(r"^(BAB\s+[IVXLC]+\b|[A-Z]\.\s+\S)", re.M)


def recursive_split(text: str, size: int, overlap: int = 0, seps: list[str] = SEPARATORS) -> list[str]:
    """Potong di pemisah paling kasar yang ada, turun ke pemisah lebih halus hanya kalau perlu."""
    if len(text) <= size:
        return [text]
    sep = next(s for s in seps if s == "" or s in text)
    finer = seps[seps.index(sep) + 1 :]
    pieces = [p + sep for p in text.split(sep)] if sep else list(text)
    pieces[-1] = pieces[-1][: len(pieces[-1]) - len(sep)] if sep else pieces[-1]

    small: list[str] = []
    for p in pieces:
        small.extend(recursive_split(p, size, overlap, finer) if len(p) > size else [p])

    chunks, current = [], ""
    for p in small:
        if current and len(current) + len(p) > size:
            chunks.append(current)
            current = current[-overlap:] if overlap else ""  # ulangi ekor chunk sebelumnya
            if len(current) + len(p) > size:
                current = ""
        current += p
    if current:
        chunks.append(current)
    return chunks


def split_by_section(text: str, size: int) -> list[dict]:
    """Satu chunk per bagian; bagian yang terlalu panjang dipecah dan tetap membawa judulnya."""
    starts = [m.start() for m in HEADING.finditer(text)] or [0]
    if starts[0] != 0:
        starts.insert(0, 0)
    out = []
    for a, b in zip(starts, starts[1:] + [len(text)]):
        section = text[a:b].strip()
        heading = section.splitlines()[0]
        for piece in recursive_split(section, size):
            out.append({"heading": heading, "text": piece.strip()})
    return out
