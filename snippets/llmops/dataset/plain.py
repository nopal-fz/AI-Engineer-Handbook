"""Menyusun dataset evaluasi: buang duplikat, bagi per kelompok, dan hitung seberapa yakin angkanya."""

import math
import random
from collections import defaultdict
from collections.abc import Callable

import numpy as np


def dedupe(items: list[dict], vecs: np.ndarray, threshold: float = 0.95) -> list[dict]:
    """Buang pertanyaan yang hampir sama (cosine >= threshold) supaya satu topik tidak dihitung berkali-kali."""
    keep: list[int] = []
    for i in range(len(items)):
        if all(float(vecs[i] @ vecs[j]) < threshold for j in keep):
            keep.append(i)
    return [items[i] for i in keep]


def stratified_sample(items: list[dict], key: str, per_group: int, seed: int = 0) -> list[dict]:
    """Ambil jumlah yang sama dari setiap kelompok (misalnya formal, santai, tidak bisa dijawab)."""
    groups: dict[str, list[dict]] = defaultdict(list)
    for it in items:
        groups[str(it[key])].append(it)
    rng = random.Random(seed)
    out = []
    for g in sorted(groups):
        out += rng.sample(groups[g], min(per_group, len(groups[g])))
    return out


def synthesize(chunk_text: str, llm: Callable[[str], str], n: int = 3) -> list[str]:
    """Minta LLM menulis pertanyaan dari satu chunk. Hasilnya tetap harus dibaca manusia sebelum dipakai."""
    raw = llm(f"Tulis {n} pertanyaan berbeda yang jawabannya ada di teks ini, satu per baris:\n{chunk_text}")
    return [q.strip("-0123456789. ").strip() for q in raw.splitlines() if q.strip()][:n]


def wilson_interval(correct: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Interval kepercayaan 95% untuk akurasi. Dengan n kecil, intervalnya lebar."""
    if n == 0:
        return (0.0, 1.0)
    p = correct / n
    denom = 1 + z**2 / n
    centre = (p + z**2 / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z**2 / (4 * n**2)) / denom
    return (max(0.0, centre - half), min(1.0, centre + half))
