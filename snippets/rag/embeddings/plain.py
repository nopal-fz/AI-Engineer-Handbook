"""Embedding dengan sentence-transformers: awalan e5, normalisasi, dan ranking dengan cosine."""

import numpy as np
from sentence_transformers import SentenceTransformer

MODEL = "intfloat/multilingual-e5-small"


def load(name: str = MODEL) -> SentenceTransformer:
    return SentenceTransformer(name)


def embed_passages(model: SentenceTransformer, texts: list[str]) -> np.ndarray:
    # normalize_embeddings=True: panjang tiap vektor jadi 1, jadi dot product = cosine.
    return model.encode(texts, prompt="passage: ", normalize_embeddings=True)


def embed_query(model: SentenceTransformer, text: str) -> np.ndarray:
    return model.encode([text], prompt="query: ", normalize_embeddings=True)[0]


def rank(query_vec: np.ndarray, passage_vecs: np.ndarray, k: int = 3) -> list[tuple[int, float]]:
    scores = passage_vecs @ query_vec
    top = np.argsort(-scores)[:k]
    return [(int(i), float(scores[i])) for i in top]
