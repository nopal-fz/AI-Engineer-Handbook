"""Mengevaluasi model hasil tuning: akurasi per kelas, kelas yang tertukar, dan output di luar format."""

from collections import Counter, defaultdict


def per_class(gold: list[str], pred: list[str]) -> dict[str, float]:
    hit, n = defaultdict(int), Counter(gold)
    for g, p in zip(gold, pred):
        hit[g] += g == p
    return {k: hit[k] / n[k] for k in n}


def top_confusions(gold: list[str], pred: list[str], k: int = 3) -> list[tuple[tuple[str, str], int]]:
    return Counter((g, p) for g, p in zip(gold, pred) if g != p).most_common(k)


def format_violations(pred: list[str], allowed: set[str]) -> float:
    """Bagian output yang bukan label yang sah. Model dasar sering mengarang nama bagian sendiri."""
    return sum(p not in allowed for p in pred) / len(pred)
