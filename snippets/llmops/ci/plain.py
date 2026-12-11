"""Membandingkan dua versi sistem di dataset yang sama, lalu memutuskan boleh rilis atau tidak."""

import math
import random


def paired_bootstrap(a: list[int], b: list[int], iters: int = 2000, seed: int = 0) -> tuple[float, float, float]:
    """a, b: 1 kalau benar, 0 kalau salah, untuk pertanyaan yang sama. Mengembalikan selisih b - a dan interval 95%-nya."""
    n = len(a)
    rng = random.Random(seed)
    diffs = []
    for _ in range(iters):
        idx = [rng.randrange(n) for _ in range(n)]
        diffs.append(sum(b[i] - a[i] for i in idx) / n)
    diffs.sort()
    return (sum(b) - sum(a)) / n, diffs[int(0.025 * iters)], diffs[int(0.975 * iters) - 1]


def mcnemar_p(a: list[int], b: list[int]) -> float:
    """Uji McNemar eksak: hanya pertanyaan yang hasilnya berbeda antar-versi yang dihitung."""
    only_a = sum(1 for x, y in zip(a, b) if x and not y)
    only_b = sum(1 for x, y in zip(a, b) if y and not x)
    n, k = only_a + only_b, min(only_a, only_b)
    if n == 0:
        return 1.0
    return min(1.0, 2 * sum(math.comb(n, i) for i in range(k + 1)) / 2**n)


def gate(baseline: list[int], candidate: list[int], max_drop: float = 0.02) -> tuple[bool, str]:
    """Tolak kalau batas bawah selisih lebih buruk dari max_drop. Kenaikan kecil yang tidak signifikan tetap boleh."""
    diff, lo, hi = paired_bootstrap(baseline, candidate)
    ok = lo >= -max_drop
    return ok, f"selisih {diff:+.3f} (95% CI {lo:+.3f} sampai {hi:+.3f}), McNemar p={mcnemar_p(baseline, candidate):.3f}"
