"""Fine-tuning snippets that need torch: PEFT LoRA on a tiny random Qwen2 model and the SFT loop. Runs in the model job."""

import os

import pytest

if os.environ.get("REQUIRE_MODEL"):  # the model job must not skip silently
    import peft  # noqa: F401
    import torch
    import transformers
else:
    torch = pytest.importorskip("torch")
    transformers = pytest.importorskip("transformers")
    pytest.importorskip("peft")

from snippets.finetune.lora import peft_version  # noqa: E402
from snippets.finetune.training import loop  # noqa: E402


def tiny_qwen():
    # Built from a config, not downloaded: same architecture as Qwen2.5, far fewer and smaller layers.
    cfg = transformers.Qwen2Config(
        vocab_size=128, hidden_size=64, intermediate_size=128, num_hidden_layers=2, num_attention_heads=4, num_key_value_heads=2, max_position_embeddings=64
    )
    torch.manual_seed(0)
    return transformers.Qwen2ForCausalLM(cfg)


def test_peft_trainable_count_matches_formula():
    model, trainable, total = peft_version.wrap(tiny_qwen())
    head_dim = 64 // 4
    per_layer = 8 * (64 + 64) + 2 * 8 * (64 + 2 * head_dim) + 8 * (64 + 64)  # q, k, v, o
    assert trainable == 2 * per_layer
    assert trainable < total / 10


def test_sft_loop_lowers_loss_on_a_memorisable_batch():
    model, _, _ = peft_version.wrap(tiny_qwen())
    ids = torch.tensor([[5, 6, 7, 8, 9, 10, 11, 12]] * 4)
    labels = ids.clone()
    labels[:, :4] = -100  # only the "answer" half is learned
    att = torch.ones_like(ids)
    batches = lambda: [(ids, att, labels)]
    log = loop.train(model, batches, batches, lr=2e-2, epochs=30, warmup_frac=0.1)
    assert log["val"][-1] < log["val"][0] * 0.85  # frozen random weights limit how far an attention-only adapter can go
    assert loop.schedule(0, 10, 2) == 0.5 and loop.schedule(10, 10, 2) == 0.0
