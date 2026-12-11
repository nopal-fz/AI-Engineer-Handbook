"""Ringkasan latensi dan biaya dari trace: persentil, rincian per langkah, dan biaya per permintaan."""

import math


def percentile(values: list[float], p: float) -> float:
    """Persentil dengan interpolasi linear, seperti numpy.percentile bawaan."""
    s = sorted(values)
    k = (len(s) - 1) * p / 100
    lo, hi = math.floor(k), math.ceil(k)
    return s[lo] + (s[hi] - s[lo]) * (k - lo)


def breakdown(traces: list[dict]) -> dict[str, dict[str, float]]:
    """traces: [{"spans": [{"name", "ms"}, ...]}, ...] -> p50 dan p95 per nama span."""
    by: dict[str, list[float]] = {}
    for t in traces:
        for s in t["spans"]:
            by.setdefault(s["name"], []).append(s["ms"])
    return {k: {"p50": percentile(v, 50), "p95": percentile(v, 95)} for k, v in by.items()}


def cost(tokens_in: int, tokens_out: int, price_in_per_m: float, price_out_per_m: float) -> float:
    """Harga per sejuta token, dalam mata uang apa pun yang dipakai harganya."""
    return tokens_in / 1e6 * price_in_per_m + tokens_out / 1e6 * price_out_per_m
