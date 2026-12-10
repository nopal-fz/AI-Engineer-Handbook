"""Post-retrieval tanpa framework: rerank, gabung urutan dengan RRF, MMR, dan urutan konteks."""

from collections.abc import Callable

import numpy as np

Score = Callable[[list[tuple[str, str]]], list[float]]  # cross-encoder: pasangan (pertanyaan, chunk) -> skor


def rerank(question: str, chunks: list[str], candidates: list[int], score: Score, top_n: int = 3) -> list[int]:
    scores = score([(question, chunks[i]) for i in candidates])
    order = np.argsort(-np.asarray(scores), kind="stable")
    return [candidates[i] for i in order[:top_n]]


def rrf(rankings: list[list[int]], k: int = 60) -> list[int]:
    score: dict[int, float] = {}
    for ranking in rankings:
        for pos, item in enumerate(ranking):
            score[item] = score.get(item, 0.0) + 1 / (k + pos + 1)
    return sorted(score, key=lambda i: -score[i])


def mmr(query: np.ndarray, vecs: np.ndarray, k: int, lam: float = 0.7) -> list[int]:
    """Pilih satu per satu: relevan ke query, tapi tidak mirip dengan yang sudah terpilih."""
    rel = vecs @ query
    picked: list[int] = []
    while len(picked) < min(k, len(vecs)):
        redundancy = (vecs @ vecs[picked].T).max(axis=1) if picked else np.zeros(len(vecs))
        score = lam * rel - (1 - lam) * redundancy
        score[picked] = -np.inf
        picked.append(int(np.argmax(score)))
    return picked


def ends_first(ranked: list[str]) -> list[str]:
    """Taruh chunk terbaik di awal dan akhir konteks, yang lemah di tengah (lost in the middle)."""
    front, back = [], []
    for i, c in enumerate(ranked):
        (front if i % 2 == 0 else back).append(c)
    return front + back[::-1]
