"""Fine-tuning snippets that run without torch: data prep, LoRA math, evaluation, embedding loss, DPO."""

import json
import math

import numpy as np
import pytest

from snippets.finetune.data import plain as data
from snippets.finetune.dpo import plain as dpo
from snippets.finetune.embedding import plain as emb
from snippets.finetune.evaluation import plain as ev
from snippets.finetune.lora import plain as lora


def test_chat_format_masking_split_and_checks():
    ex = data.to_chat("bisa cuti semester 1?", "BAB I | H. Status Cuti Akademik", system="Tentukan bagian pedoman.")
    assert [m["role"] for m in ex["messages"]] == ["system", "user", "assistant"]
    ids, labels = data.mask_prompt([1, 2, 3], [7, 8])
    assert ids == [1, 2, 3, 7, 8] and labels == [-100, -100, -100, 7, 8]
    rows = [{"y": "a"}] * 10 + [{"y": "b"}] * 5
    train, val = data.split_by_label(rows, "y")
    assert len(val) == 3 and {r["y"] for r in val} == {"a", "b"} and len(train) == 12
    lines = ['{"q": "a", "a": "x"}', "{rusak", '{"q": "", "a": "x"}', '{"q": "a", "a": "x"}', json.dumps({"q": "kata " * 50, "a": "x"})]
    probs = data.check_jsonl(lines, ("q", "a"), lambda t: len(t.split()), max_tokens=20)
    assert probs == ["baris 2: bukan JSON", "baris 3: kolom kosong ['q']", "baris 4: duplikat", "baris 5: lebih dari 20 token, akan terpotong"]


def test_lora_starts_identical_counts_params_and_merges():
    rng = np.random.default_rng(1)
    W = rng.normal(size=(6, 10))
    layer = lora.LoRALinear(W, r=2, alpha=4)
    x = rng.normal(size=(3, 10))
    assert np.allclose(layer(x), x @ W.T)  # B starts at zero
    assert layer.trainable() == 2 * (6 + 10) and W.size == 60
    layer.B = rng.normal(size=(6, 2))
    assert np.allclose(layer(x), x @ layer.merged().T)


def test_evaluation_helpers():
    gold = ["A", "A", "B", "X"]
    pred = ["A", "B", "B", "ngarang"]
    assert ev.per_class(gold, pred) == {"A": 0.5, "B": 1.0, "X": 0.0}
    assert ev.top_confusions(gold, pred, 1) == [(("A", "B"), 1)]
    assert ev.format_violations(pred, {"A", "B", "X"}) == 0.25


def test_in_batch_loss_and_hit():
    q = np.eye(3)
    good = emb.in_batch_loss(q, np.eye(3))
    shuffled = emb.in_batch_loss(q, np.eye(3)[[1, 2, 0]])
    assert good < 0.01 < shuffled
    assert emb.hit_at_1(q, np.eye(3), [0, 1, 2]) == 1.0


def test_dpo_loss():
    assert dpo.dpo_loss(-10, -12, -10, -12) == pytest.approx(math.log(2))
    assert dpo.dpo_loss(-8, -14, -10, -12) < math.log(2) < dpo.dpo_loss(-14, -8, -10, -12)
    assert dpo.preference_pair("q", "baik", "buruk")["chosen"] == "baik"
