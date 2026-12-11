"""Training loop SFT dengan PyTorch: masking prompt, warmup lalu turun linear, gradient clipping, loss validasi."""

import math

import torch


def schedule(step: int, total: int, warmup: int) -> float:
    """Pengali learning rate: naik linear selama warmup, lalu turun linear ke nol."""
    if step < warmup:
        return (step + 1) / warmup
    return max(0.0, (total - step) / max(1, total - warmup))


def train(model, train_batches, val_batches, lr: float, epochs: int, warmup_frac: float = 0.1, clip: float = 1.0) -> dict:
    """train_batches dan val_batches: fungsi tanpa argumen yang mengembalikan daftar (input_ids, attention_mask, labels)."""
    params = [p for p in model.parameters() if p.requires_grad]  # dengan LoRA, hanya adapter
    opt = torch.optim.AdamW(params, lr=lr)
    total = epochs * len(train_batches())
    warmup = max(1, math.floor(total * warmup_frac))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: schedule(s, total, warmup))
    log = {"train": [], "val": [evaluate(model, val_batches())]}
    for _ in range(epochs):
        for ids, att, labels in train_batches():
            model.train()
            loss = model(input_ids=ids, attention_mask=att, labels=labels).loss
            loss.backward()
            torch.nn.utils.clip_grad_norm_(params, clip)  # mencegah satu batch aneh merusak bobot
            opt.step()
            sched.step()
            opt.zero_grad()
            log["train"].append(loss.item())
        log["val"].append(evaluate(model, val_batches()))
    return log


@torch.no_grad()
def evaluate(model, batches) -> float:
    model.eval()
    losses = [model(input_ids=i, attention_mask=a, labels=l).loss.item() for i, a, l in batches]
    return sum(losses) / len(losses)
