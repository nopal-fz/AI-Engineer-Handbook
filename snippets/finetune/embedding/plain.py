"""Loss in-batch negatives untuk fine-tuning embedding: pasangan yang benar harus paling mirip di batch-nya."""

import numpy as np


def in_batch_loss(q: np.ndarray, p: np.ndarray, temperature: float = 0.05) -> float:
    """q[i] dan p[i] pasangan (pertanyaan, chunk). Semua p[j] lain di batch dianggap negatif untuk q[i]."""
    q = q / np.linalg.norm(q, axis=1, keepdims=True)
    p = p / np.linalg.norm(p, axis=1, keepdims=True)
    logits = q @ p.T / temperature
    logits -= logits.max(axis=1, keepdims=True)
    log_probs = logits - np.log(np.exp(logits).sum(axis=1, keepdims=True))
    return float(-np.mean(np.diag(log_probs)))


def hit_at_1(q: np.ndarray, chunks: np.ndarray, gold: list[int]) -> float:
    return float(np.mean(np.argmax(q @ chunks.T, axis=1) == np.asarray(gold)))
