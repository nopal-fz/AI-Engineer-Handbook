"""Sinyal drift sederhana: pergeseran campuran kategori (PSI) dan pergeseran pusat embedding pertanyaan."""

import math
from collections import Counter

import numpy as np


def psi(baseline: list[str], current: list[str], eps: float = 1e-4) -> float:
    """Population Stability Index. Aturan praktis: < 0,1 stabil, 0,1-0,25 perlu dilihat, > 0,25 bergeser besar."""
    cats = set(baseline) | set(current)
    b, c = Counter(baseline), Counter(current)
    total = 0.0
    for k in cats:
        p, q = max(b[k] / len(baseline), eps), max(c[k] / len(current), eps)
        total += (q - p) * math.log(q / p)
    return total


def centroid_shift(baseline: np.ndarray, current: np.ndarray) -> float:
    """1 - cosine antara rata-rata embedding dua periode. Naik kalau topik pertanyaan berubah."""
    a, b = baseline.mean(axis=0), current.mean(axis=0)
    return float(1 - a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))


def rate_alert(flags: list[bool], window: int, threshold: float) -> list[int]:
    """Indeks saat proporsi flag (misalnya jawaban menolak) di jendela terakhir melewati ambang."""
    return [i for i in range(window - 1, len(flags)) if sum(flags[i - window + 1 : i + 1]) / window > threshold]
