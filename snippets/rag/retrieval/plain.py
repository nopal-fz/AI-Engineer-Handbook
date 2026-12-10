"""Dense, BM25, hybrid, dan RRF tanpa framework."""

import re

import numpy as np
from rank_bm25 import BM25Okapi

STOPWORDS = set("yang dan di ke dari untuk dengan adalah ini itu pada atau dalam berapa apa bagaimana gimana kalau ga".split())


def tokenize(text: str) -> list[str]:
    return [t for t in re.findall(r"\w+", text.lower()) if len(t) > 1 and t not in STOPWORDS]


def dense_scores(query_vec: np.ndarray, chunk_vecs: np.ndarray) -> np.ndarray:
    return chunk_vecs @ query_vec  # vektor sudah dinormalisasi, jadi ini cosine


def bm25_scores(bm25: BM25Okapi, query: str) -> np.ndarray:
    return bm25.get_scores(tokenize(query))


def min_max(x: np.ndarray) -> np.ndarray:
    span = x.max() - x.min()
    return (x - x.min()) / span if span else np.zeros_like(x)


def hybrid(dense: np.ndarray, sparse: np.ndarray, alpha: float = 0.7) -> np.ndarray:
    """Jumlah berbobot skor yang sudah diskalakan ke 0..1. alpha = bobot dense."""
    return alpha * min_max(dense) + (1 - alpha) * min_max(sparse)


def rrf(rankings: list[list[int]], k: int = 60) -> list[int]:
    """Reciprocal rank fusion: hanya posisi yang dipakai, skor mentah diabaikan."""
    score: dict[int, float] = {}
    for ranking in rankings:
        for pos, item in enumerate(ranking):
            score[item] = score.get(item, 0.0) + 1 / (k + pos + 1)
    return sorted(score, key=lambda i: -score[i])


def ranking(scores: np.ndarray) -> list[int]:
    return [int(i) for i in np.argsort(-scores, kind="stable")]
