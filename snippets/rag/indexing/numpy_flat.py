"""Index paling sederhana: simpan semua vektor, bandingkan query dengan semuanya (exact search)."""

import numpy as np


class FlatIndex:
    def __init__(self, dim: int):
        self.vectors = np.empty((0, dim), dtype=np.float32)
        self.payloads: list[dict] = []

    def add(self, vectors: np.ndarray, payloads: list[dict]) -> None:
        vectors = vectors / np.linalg.norm(vectors, axis=1, keepdims=True)
        self.vectors = np.vstack([self.vectors, vectors.astype(np.float32)])
        self.payloads += payloads

    def search(self, query: np.ndarray, k: int = 5, where: dict | None = None) -> list[tuple[float, dict]]:
        scores = self.vectors @ (query / np.linalg.norm(query))
        if where:  # filter metadata: chunk yang tidak cocok tidak boleh menang
            mask = np.array([all(p.get(key) == v for key, v in where.items()) for p in self.payloads])
            scores = np.where(mask, scores, -np.inf)
        top = np.argsort(-scores)[:k]
        return [(float(scores[i]), self.payloads[i]) for i in top if np.isfinite(scores[i])]
