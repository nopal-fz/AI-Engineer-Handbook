"""Evaluasi retrieval dengan golden set: hit@k, MRR, dan nDCG, dihitung dari bagian dokumen yang benar."""

import math
from collections.abc import Callable


def hit_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    return float(any(s in gold for s in ranked[:k]))


def reciprocal_rank(ranked: list[str], gold: set[str], k: int = 10) -> float:
    for pos, s in enumerate(ranked[:k], 1):
        if s in gold:
            return 1 / pos
    return 0.0


def ndcg_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    rel = [s in gold for s in ranked[:k]]
    dcg = sum(1 / math.log2(i + 2) for i, r in enumerate(rel) if r)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, len(gold))))
    return dcg / ideal if ideal else 0.0


def evaluate_retrieval(golden: list[dict], retrieve: Callable[[str], list[str]]) -> dict:
    """retrieve(question) mengembalikan bagian dokumen (section) chunk teratas, berurutan."""
    rows = [g for g in golden if g["answerable"]]
    runs = [(retrieve(g["question"]), set(g["gold_sections"])) for g in rows]
    n = len(runs)
    return {
        "n": n,
        "hit@1": sum(hit_at_k(r, g, 1) for r, g in runs) / n,
        "hit@3": sum(hit_at_k(r, g, 3) for r, g in runs) / n,
        "mrr@10": sum(reciprocal_rank(r, g) for r, g in runs) / n,
        "ndcg@5": sum(ndcg_at_k(r, g, 5) for r, g in runs) / n,
    }
