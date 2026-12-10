"""Query transformation tanpa framework: rewrite, multi-query, HyDE, decomposition."""

from collections.abc import Callable

REWRITE = (
    "Tulis ulang pertanyaan mahasiswa berikut jadi pertanyaan formal yang lengkap dan jelas, "
    "dengan istilah yang mungkin dipakai di dokumen pedoman akademik. Jawab dengan pertanyaannya saja.\n\n{q}"
)
MULTI = "Tulis {n} versi lain dari pertanyaan berikut dengan sudut pandang berbeda, satu per baris, tanpa nomor.\n\n{q}"
HYDE = "Tulis satu paragraf pendek bergaya pedoman akademik yang menjawab pertanyaan berikut. Boleh menebak.\n\n{q}"
DECOMPOSE = "Pecah pertanyaan berikut jadi pertanyaan-pertanyaan kecil yang masing-masing bisa dijawab sendiri, satu per baris.\n\n{q}"

LLM = Callable[[str], str]
Search = Callable[[str], list[int]]  # mengembalikan id chunk, terbaik dulu


def rewrite(q: str, llm: LLM) -> str:
    return llm(REWRITE.format(q=q)).strip()


def lines(text: str) -> list[str]:
    return [l.strip(" -•\t") for l in text.splitlines() if l.strip(" -•\t")]


def rrf(rankings: list[list[int]], k: int = 60) -> list[int]:
    score: dict[int, float] = {}
    for ranking in rankings:
        for pos, item in enumerate(ranking):
            score[item] = score.get(item, 0.0) + 1 / (k + pos + 1)
    return sorted(score, key=lambda i: -score[i])


def multi_query(q: str, llm: LLM, search: Search, n: int = 3) -> list[int]:
    """Cari dengan pertanyaan asli dan n variasinya, lalu gabungkan dengan RRF."""
    queries = [q, *lines(llm(MULTI.format(q=q, n=n)))[:n]]
    return rrf([search(x) for x in queries])


def hyde(q: str, llm: LLM, search_by_passage: Search) -> list[int]:
    """Cari pakai jawaban karangan LLM, bukan pertanyaannya. Embed sebagai dokumen ("passage: ")."""
    return search_by_passage(llm(HYDE.format(q=q)))


def decompose(q: str, llm: LLM) -> list[str]:
    return lines(llm(DECOMPOSE.format(q=q)))
