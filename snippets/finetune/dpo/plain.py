"""DPO: model diajari lebih menyukai jawaban yang dipilih manusia, relatif terhadap model referensi."""

import math


def dpo_loss(policy_chosen: float, policy_rejected: float, ref_chosen: float, ref_rejected: float, beta: float = 0.1) -> float:
    """Input: total log-probabilitas setiap jawaban di bawah model yang dilatih dan model referensi yang dibekukan."""
    margin = beta * ((policy_chosen - ref_chosen) - (policy_rejected - ref_rejected))
    return math.log1p(math.exp(-margin)) if margin > -30 else -margin  # = -log sigmoid(margin)


def preference_pair(question: str, chosen: str, rejected: str) -> dict:
    """Format data yang dipakai DPOTrainer di TRL."""
    return {"prompt": question, "chosen": chosen, "rejected": rejected}
