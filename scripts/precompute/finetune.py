"""Fine-tune small models for the Fine-tuning module (GPU if available, otherwise CPU).

Task: given a student's question, name the section of the UNESA academic guide that answers it,
or TIDAK ADA when the guide does not cover it. Training data is data/finetune/train.jsonl (131
hand-written questions, none from the golden set); the test set is the 73-question golden set.

Two experiments:

    python scripts/precompute/finetune.py lora 2e-4 mid   # LoRA on Qwen2.5-0.5B-Instruct, one learning rate
    python scripts/precompute/finetune.py embed           # fine-tune multilingual-e5-small with in-batch negatives
    python scripts/precompute/finetune.py merge           # writes public/data/finetune.json

The LoRA job evaluates the base model (zero-shot, same prompt) and the tuned adapter on the golden
set and logs train and validation loss. Greedy decoding, fixed seeds.
"""

import json
import math
import os
import random
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / "tmp"
LM = os.environ.get("HANDBOOK_FT_LM", "Qwen/Qwen2.5-0.5B-Instruct")  # override only for smoke tests
EMBEDDER = os.environ.get("HANDBOOK_EMBEDDER", "intfloat/multilingual-e5-small")
SEED = 0
EPOCHS = 3
BATCH = 8  # effective batch: MICRO examples per forward pass, accumulated to BATCH
MICRO = 2  # a 152k-token vocabulary makes the logits large; small micro-batches keep a CPU runner within memory
LORA = {"r": 8, "lora_alpha": 16, "lora_dropout": 0.05, "target_modules": ["q_proj", "k_proj", "v_proj", "o_proj"]}


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def sections() -> list[str]:
    chunks = read_jsonl(ROOT / "data" / "chunks.jsonl")
    names = []
    for c in chunks:
        name = "Kata pengantar" if not c["bab"] else f"{c['bab']} | {c['section']}" if c["section"] else ""
        if name and name not in names:
            names.append(name)
    return names


def split(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    """Every fifth question of each section goes to validation, so both sets cover all sections."""
    seen: dict[str, int] = {}
    train, val = [], []
    for r in rows:
        k = seen.get(r["section"], 0)
        seen[r["section"]] = k + 1
        (val if k % 5 == 4 else train).append(r)
    return train, val


def golden() -> list[dict]:
    return [
        {"id": q["id"], "question": q["question"], "gold": q["gold_sections"] or ["TIDAK ADA"], "answerable": q["answerable"], "style": q["style"]}
        for q in read_jsonl(ROOT / "data" / "golden_set.jsonl")
    ]


def prompt_for(question: str, names: list[str]) -> str:
    options = "\n".join(f"- {n}" for n in names + ["TIDAK ADA"])
    return (
        "Tentukan bagian Pedoman Akademik UNESA 2024 yang menjawab pertanyaan berikut.\n"
        f"Pilihan bagian:\n{options}\n\n"
        "Jawab hanya dengan nama bagian persis seperti di daftar, atau TIDAK ADA jika pedoman tidak membahasnya.\n\n"
        f"Pertanyaan: {question}"
    )


def to_label(text: str, names: list[str]) -> str:
    text = text.strip().splitlines()[0].strip(" -.`*") if text.strip() else ""
    if text.upper().startswith("TIDAK ADA"):
        return "TIDAK ADA"
    for n in names:
        if text == n:
            return n
    # Accept the section letter and title without the chapter prefix, e.g. "H. Status Cuti Akademik".
    for n in names:
        if " | " in n and text == n.split(" | ", 1)[1]:
            return n
    return "LAINNYA"


def lora(lr: float, tag: str) -> None:
    import torch
    from peft import LoraConfig, get_peft_model
    from transformers import AutoModelForCausalLM, AutoTokenizer

    random.seed(SEED)
    torch.manual_seed(SEED)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    names = sections()
    rows = read_jsonl(ROOT / "data" / "finetune" / "train.jsonl")
    train, val = split(rows)
    tok = AutoTokenizer.from_pretrained(LM)
    model = AutoModelForCausalLM.from_pretrained(LM, dtype=torch.float32).to(device)  # float32 even on GPU: same numbers on any machine

    def encode(r: dict) -> tuple[list[int], list[int]]:
        """Prompt tokens get label -100, so the loss counts only the answer the model must learn to write."""
        msgs = [{"role": "user", "content": prompt_for(r["question"], names)}]
        p = tok.apply_chat_template(msgs, add_generation_prompt=True, tokenize=True)
        if not isinstance(p, list):  # newer transformers return a BatchEncoding
            p = list(p["input_ids"])
        a = tok(r["section"] + tok.eos_token, add_special_tokens=False)["input_ids"]
        return p + a, [-100] * len(p) + a

    def batches(data: list[dict], shuffle: bool):
        order = list(range(len(data)))
        if shuffle:
            random.shuffle(order)
        for i in range(0, len(order), BATCH):
            enc = [encode(data[j]) for j in order[i : i + BATCH]]
            width = max(len(x) for x, _ in enc)
            ids = torch.full((len(enc), width), tok.pad_token_id)
            lab = torch.full((len(enc), width), -100)
            att = torch.zeros((len(enc), width), dtype=torch.long)
            for k, (x, y) in enumerate(enc):
                ids[k, : len(x)] = torch.tensor(x)
                lab[k, : len(y)] = torch.tensor(y)
                att[k, : len(x)] = 1
            yield ids.to(device), att.to(device), lab.to(device)

    def predict(m, qs: list[dict]) -> list[dict]:
        m.eval()
        out = []
        for q in qs:
            msgs = [{"role": "user", "content": prompt_for(q["question"], names)}]
            enc = tok.apply_chat_template(msgs, add_generation_prompt=True, return_tensors="pt", return_dict=True).to(device)
            with torch.no_grad():
                gen = m.generate(**enc, max_new_tokens=32, do_sample=False)
            text = tok.decode(gen[0, enc["input_ids"].shape[1] :], skip_special_tokens=True)
            label = to_label(text, names)
            out.append({"id": q["id"], "raw": text.strip(), "pred": label, "correct": label in q["gold"]})
        return out

    def val_loss(m) -> float:
        m.eval()
        total, n = 0.0, 0
        with torch.no_grad():
            for ids, att, lab in batches(val, False):
                for k in range(0, ids.shape[0], MICRO):
                    total += m(input_ids=ids[k : k + MICRO], attention_mask=att[k : k + MICRO], labels=lab[k : k + MICRO]).loss.item() * min(MICRO, ids.shape[0] - k)
                    n += min(MICRO, ids.shape[0] - k)
        return total / n

    test = golden()
    base = predict(model, test) if tag == "mid" else None  # the base model is the same for every learning rate

    model = get_peft_model(model, LoraConfig(task_type="CAUSAL_LM", **LORA))
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    total = sum(p.numel() for p in model.parameters())
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=lr, weight_decay=0.0)
    steps_per_epoch = math.ceil(len(train) / BATCH)
    total_steps = EPOCHS * steps_per_epoch
    warmup = max(1, total_steps // 10)
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1.0, (s + 1) / warmup) * max(0.0, (total_steps - s) / max(1, total_steps - warmup)))

    log = {"step": [], "train_loss": [], "val_step": [0], "val_loss": [round(val_loss(model), 4)]}
    t0 = time.perf_counter()
    step = 0
    for epoch in range(EPOCHS):
        for ids, att, lab in batches(train, True):
            model.train()
            n_tok = (lab[:, 1:] != -100).sum().clamp(min=1)
            loss_sum = 0.0
            for k in range(0, ids.shape[0], MICRO):
                part = lab[k : k + MICRO]
                w = (part[:, 1:] != -100).sum() / n_tok  # weight by answer tokens so the batch loss equals one big batch
                loss = model(input_ids=ids[k : k + MICRO], attention_mask=att[k : k + MICRO], labels=part).loss * w
                loss.backward()
                loss_sum += loss.item()
            loss = torch.tensor(loss_sum)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            opt.zero_grad()
            step += 1
            log["step"].append(step)
            log["train_loss"].append(round(loss.item(), 4))
            print(tag, "step", step, round(loss.item(), 4), flush=True)
        log["val_step"].append(step)
        log["val_loss"].append(round(val_loss(model), 4))
        print(tag, "epoch", epoch + 1, "val", log["val_loss"][-1], flush=True)
    seconds = round(time.perf_counter() - t0, 1)

    tuned = predict(model, test)
    TMP.mkdir(exist_ok=True)
    result = {
        "tag": tag,
        "lr": lr,
        "epochs": EPOCHS,
        "batch": BATCH,
        "train_size": len(train),
        "val_size": len(val),
        "steps": total_steps,
        "train_seconds": seconds,
        "hardware": torch.cuda.get_device_name(0) if device == "cuda" else "CPU",
        "trainable_params": trainable,
        "total_params": total,
        "log": log,
        "tuned": tuned,
        "base": base,
    }
    (TMP / f"lora-{tag}.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")


def embed() -> None:
    import numpy as np
    import torch
    from sentence_transformers import SentenceTransformer

    random.seed(SEED)
    torch.manual_seed(SEED)
    names = sections()
    chunks = read_jsonl(ROOT / "data" / "chunks.jsonl")
    sec = ["Kata pengantar" if not c["bab"] else f"{c['bab']} | {c['section']}" if c["section"] else c["bab"] for c in chunks]
    rows = [r for r in read_jsonl(ROOT / "data" / "finetune" / "train.jsonl") if r["section"] != "TIDAK ADA"]
    train, _ = split(rows)
    model = SentenceTransformer(EMBEDDER, device="cuda" if torch.cuda.is_available() else "cpu")

    def section_hits(m) -> list[dict]:
        cv = m.encode([f"passage: {c['text']}" for c in chunks], normalize_embeddings=True)
        out = []
        for q in golden():
            if not q["answerable"]:
                continue
            qv = m.encode([f"query: {q['question']}"], normalize_embeddings=True)[0]
            order = list(np.argsort(-(cv @ qv)))
            top = [sec[i] for i in order[:3]]
            out.append({"id": q["id"], "top1": top[0], "hit1": top[0] in q["gold"], "hit3": any(t in q["gold"] for t in top)})
        return out

    before = section_hits(model)

    # Pair each question with the chunk of its section that shares the most words with it.
    def overlap(a: str, b: str) -> int:
        return len(set(a.lower().split()) & set(b.lower().split()))

    pairs = []
    for r in train:
        cands = [i for i, s in enumerate(sec) if s == r["section"]]
        best = max(cands, key=lambda i: overlap(r["question"], chunks[i]["text"]))
        pairs.append((f"query: {r['question']}", f"passage: {chunks[best]['text']}"))

    def features(texts: list[str]) -> dict:
        # sentence-transformers 6 returns tensors plus non-tensor entries; only tensors move to the device.
        prep = model.preprocess if hasattr(model, "preprocess") else model.tokenize
        return {k: v.to(model.device) if hasattr(v, "to") else v for k, v in prep(texts).items()}

    opt = torch.optim.AdamW(model.parameters(), lr=2e-5)
    log = []
    t0 = time.perf_counter()
    model.train()
    for epoch in range(EPOCHS):
        random.shuffle(pairs)
        for i in range(0, len(pairs), 16):
            batch = pairs[i : i + 16]
            tq = features([a for a, _ in batch])
            tp = features([b for _, b in batch])
            q = model(tq)["sentence_embedding"]
            p = model(tp)["sentence_embedding"]
            q = torch.nn.functional.normalize(q, dim=-1)
            p = torch.nn.functional.normalize(p, dim=-1)
            # In-batch negatives: every other passage in the batch is a negative for this question.
            # Two questions from the same section in one batch make a false negative; with 20 sections it is rare.
            scores = q @ p.T / 0.05
            loss = torch.nn.functional.cross_entropy(scores, torch.arange(len(batch), device=scores.device))
            loss.backward()
            opt.step()
            opt.zero_grad()
            log.append(round(loss.item(), 4))
    seconds = round(time.perf_counter() - t0, 1)
    model.eval()
    after = section_hits(model)
    TMP.mkdir(exist_ok=True)
    (TMP / "embed.json").write_text(
        json.dumps({"pairs": len(pairs), "epochs": EPOCHS, "train_seconds": seconds, "loss": log, "before": before, "after": after}, ensure_ascii=False),
        encoding="utf-8",
    )


def merge() -> None:
    runs = {}
    base = None
    for path in sorted(TMP.glob("lora-*.json")):
        r = json.loads(path.read_text(encoding="utf-8"))
        base = base or r.pop("base")
        r.pop("base", None)
        runs[r["tag"]] = r
    data = {
        "model": LM,
        "embedder": EMBEDDER,
        "lora": LORA,
        "sections": sections(),
        "prompt_example": prompt_for("bisa ga cuti pas semester 1?", sections()),
        "golden": golden(),
        "base": base,
        "runs": runs,
        "embed": json.loads((TMP / "embed.json").read_text(encoding="utf-8")),
    }
    (ROOT / "public" / "data" / "finetune.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "lora":
        lora(float(sys.argv[2]), sys.argv[3])
    elif cmd == "embed":
        embed()
    else:
        merge()
