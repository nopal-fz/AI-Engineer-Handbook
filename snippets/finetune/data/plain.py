"""Menyiapkan data fine-tuning: format chat, label hanya pada jawaban, dan pembagian train/validasi per kelas."""

import json
from collections import defaultdict
from collections.abc import Callable


def to_chat(question: str, answer: str, system: str | None = None) -> dict:
    """Format percakapan yang dipakai hampir semua library SFT (TRL, Axolotl, Unsloth)."""
    msgs = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": question}]
    return {"messages": msgs + [{"role": "assistant", "content": answer}]}


def mask_prompt(prompt_ids: list[int], answer_ids: list[int]) -> tuple[list[int], list[int]]:
    """Token prompt diberi label -100 supaya loss hanya menghitung jawaban yang harus dipelajari model."""
    return prompt_ids + answer_ids, [-100] * len(prompt_ids) + answer_ids


def split_by_label(rows: list[dict], key: str, every: int = 5) -> tuple[list[dict], list[dict]]:
    """Setiap contoh ke-`every` dari tiap kelas masuk validasi, jadi semua kelas ada di kedua bagian."""
    seen: dict[str, int] = defaultdict(int)
    train, val = [], []
    for r in rows:
        seen[r[key]] += 1
        (val if seen[r[key]] % every == 0 else train).append(r)
    return train, val


def check_jsonl(lines: list[str], required: tuple[str, ...], count_tokens: Callable[[str], int], max_tokens: int) -> list[str]:
    """Masalah yang paling sering merusak training: baris rusak, kolom hilang, contoh terlalu panjang, duplikat."""
    problems, seen = [], set()
    for i, line in enumerate(lines, 1):
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            problems.append(f"baris {i}: bukan JSON")
            continue
        missing = [k for k in required if not row.get(k)]
        if missing:
            problems.append(f"baris {i}: kolom kosong {missing}")
            continue
        text = " ".join(str(row[k]) for k in required)
        if count_tokens(text) > max_tokens:
            problems.append(f"baris {i}: lebih dari {max_tokens} token, akan terpotong")
        if text in seen:
            problems.append(f"baris {i}: duplikat")
        seen.add(text)
    return problems
