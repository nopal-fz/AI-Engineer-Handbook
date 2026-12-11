"""Semantic cache: pakai ulang jawaban untuk pertanyaan yang maknanya sama, dipisah per kelompok akses."""

from collections.abc import Callable

import numpy as np


class SemanticCache:
    def __init__(self, embed: Callable[[str], np.ndarray], threshold: float = 0.95):
        self.embed = embed
        self.threshold = threshold  # terlalu rendah = jawaban pertanyaan lain ikut terpakai
        self.entries: dict[str, list[tuple[np.ndarray, str]]] = {}

    def _vec(self, text: str) -> np.ndarray:
        v = np.asarray(self.embed(text), dtype=float)
        return v / np.linalg.norm(v)

    def get(self, question: str, scope: str) -> str | None:
        """scope = kelompok hak akses; pengguna dengan akses berbeda tidak boleh berbagi cache."""
        items = self.entries.get(scope, [])
        if not items:
            return None
        q = self._vec(question)
        scores = [float(v @ q) for v, _ in items]
        best = int(np.argmax(scores))
        return items[best][1] if scores[best] >= self.threshold else None

    def put(self, question: str, answer: str, scope: str) -> None:
        self.entries.setdefault(scope, []).append((self._vec(question), answer))
