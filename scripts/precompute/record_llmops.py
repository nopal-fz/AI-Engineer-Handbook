"""Record a traced RAG run over the whole golden set for the Evaluation & LLMOps module.

For each of the 73 golden questions: hybrid retrieval (top 10), bge-reranker-base on those 10,
RRF of the two rankings, top 3 into the prompt, and Qwen2.5-1.5B-Instruct answering with one of
two prompt versions. Every step is timed and token-counted, so the site can show real traces.
Then Qwen2.5-3B-Instruct judges each answer against its context. Greedy decoding throughout.

Stages (scripts/precompute/run_local.py runs them all in order):

    python scripts/precompute/record_llmops.py gen v1      # writes tmp/gen-v1.json
    python scripts/precompute/record_llmops.py judge v1    # writes tmp/judge-v1.json
    python scripts/precompute/record_llmops.py merge       # writes public/data/llmops.json

Uses a GPU when one is available, otherwise CPU. The hardware is written into the output, because
the timings only mean something next to it.
"""

import json
import os
import platform
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from record_llm import bm25, rank, tokenize  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / "tmp"
# Environment overrides exist only for smoke tests with tiny local models.
GEN_MODEL = os.environ.get("HANDBOOK_GEN_LM", "Qwen/Qwen2.5-1.5B-Instruct")
JUDGE_MODEL = os.environ.get("HANDBOOK_JUDGE_LM", "Qwen/Qwen2.5-3B-Instruct")
RERANKER = "BAAI/bge-reranker-base"
TOP_RETRIEVE, TOP_CONTEXT = 10, 3

PROMPTS = {
    # v1 is the strict prompt from RAG Chapter 8.
    "v1": (
        "Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.\n"
        "Aturan:\n"
        "1. Jawab hanya berdasarkan konteks di bawah.\n"
        "2. Sebutkan nomor sumber dalam kurung siku, misalnya [1].\n"
        '3. Jika jawabannya tidak ada di konteks, jawab persis: "Tidak ditemukan di pedoman."\n\n'
        "Konteks:\n{context}\n\nPertanyaan: {question}\nJawaban:"
    ),
    # v2 asks for the supporting sentence first. The hypothesis: quoting before answering keeps the
    # answer closer to the context. The recording shows whether that holds for this model.
    "v2": (
        "Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.\n"
        "Aturan:\n"
        "1. Cari kalimat di konteks yang menjawab pertanyaan. Tulis kalimat itu persis setelah 'Kutipan:' beserta nomor sumbernya, misalnya [1].\n"
        "2. Lalu tulis jawaban singkat setelah 'Jawaban:', hanya dari kutipan itu.\n"
        '3. Jika tidak ada kalimat yang menjawab, tulis hanya: "Tidak ditemukan di pedoman."\n\n'
        "Konteks:\n{context}\n\nPertanyaan: {question}"
    ),
}

JUDGE_PROMPT = (
    "Kamu penilai jawaban sistem tanya-jawab Pedoman Akademik UNESA.\n"
    "Baca pertanyaan, konteks, dan jawaban. Pilih satu label:\n"
    "BENAR: jawaban menjawab pertanyaan dan semua isinya didukung konteks.\n"
    "SALAH: ada isi yang tidak ada di konteks atau bertentangan dengan konteks, atau jawaban tidak menjawab pertanyaan.\n"
    "MENOLAK: jawaban menyatakan informasinya tidak ditemukan.\n\n"
    "Pertanyaan: {question}\n\nKonteks:\n{context}\n\nJawaban: {answer}\n\n"
    "Balas dengan satu kata saja: BENAR, SALAH, atau MENOLAK."
)


def load():
    emb = json.loads((ROOT / "public" / "data" / "embeddings.json").read_text(encoding="utf-8"))
    corpus = json.loads((ROOT / "public" / "data" / "corpus.json").read_text(encoding="utf-8"))["chunks"]
    return emb["queries"], corpus, np.asarray([c["vec"] for c in emb["chunks"]])


def ms(t0: float) -> float:
    return round((time.perf_counter() - t0) * 1000, 1)


def context_of(corpus, ids) -> str:
    by_id = {c["id"]: c for c in corpus}
    return "\n\n".join(f"[{n}] ({by_id[i]['section']}, hlm. {by_id[i]['pages'][0]})\n{by_id[i]['text']}" for n, i in enumerate(ids, 1))


def device_and_dtype():
    """GPU when there is one (half precision), otherwise CPU in float32."""
    import torch

    if torch.cuda.is_available():
        return "cuda", torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    return "cpu", torch.float32


def hardware() -> str:
    import torch

    if torch.cuda.is_available():
        return f"GPU {torch.cuda.get_device_name(0)}"
    return f"CPU {platform.processor() or platform.machine()}, {os.cpu_count()} thread"


class FirstToken:
    """Streamer that only notes when the first generated token arrives (generate() first passes the prompt)."""

    def __init__(self):
        self.calls, self.t0, self.first = 0, 0.0, None

    def put(self, value):
        self.calls += 1
        if self.calls == 2 and self.first is None:
            self.first = ms(self.t0)

    def end(self):
        pass


def load_lm(name: str):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    device, dtype = device_and_dtype()
    tok = AutoTokenizer.from_pretrained(name)
    if device == "cuda":
        # device_map="auto" spills layers to CPU when the GPU is too small (the 3B judge needs about 6 GB in half precision).
        model = AutoModelForCausalLM.from_pretrained(name, dtype=dtype, device_map="auto")
    else:
        model = AutoModelForCausalLM.from_pretrained(name, dtype=dtype)
    model.eval()

    def generate(prompt: str, max_new_tokens: int) -> tuple[str, int, int, float, float]:
        enc = tok.apply_chat_template([{"role": "user", "content": prompt}], add_generation_prompt=True, return_tensors="pt", return_dict=True).to(model.device)
        n_in = int(enc["input_ids"].shape[1])
        streamer = FirstToken()
        t0 = streamer.t0 = time.perf_counter()
        with torch.no_grad():
            out = model.generate(**enc, max_new_tokens=max_new_tokens, do_sample=False, streamer=streamer)
        total = ms(t0)
        new = out[0, n_in:]
        return tok.decode(new, skip_special_tokens=True).strip(), n_in, int(new.shape[0]), streamer.first or total, total

    return generate


def gen(version: str) -> None:
    from sentence_transformers import CrossEncoder

    queries, corpus, vecs = load()
    reranker = CrossEncoder(RERANKER, device=device_and_dtype()[0])
    generate = load_lm(GEN_MODEL)
    docs = [tokenize(c["text"]) for c in corpus]
    records = []
    for q in queries:
        spans = []
        t0 = time.perf_counter()
        dense = rank(list(vecs @ np.asarray(q["vec"])))
        sparse = rank(bm25(docs, tokenize(q["question"])))
        fused = [0.0] * len(corpus)
        for ranking in (dense, sparse):
            for pos, i in enumerate(ranking):
                fused[i] += 1 / (60 + pos + 1)
        top = rank(fused)[:TOP_RETRIEVE]
        spans.append({"name": "retrieve", "ms": ms(t0), "detail": f"hybrid dense + BM25, top {TOP_RETRIEVE}"})

        t0 = time.perf_counter()
        scores = reranker.predict([(q["question"], corpus[i]["text"]) for i in top])
        by_rerank = [top[j] for j in rank(list(scores))]
        rrf = {i: 1 / (61 + top.index(i)) + 1 / (61 + by_rerank.index(i)) for i in top}
        context_idx = sorted(top, key=lambda i: (-rrf[i], i))[:TOP_CONTEXT]
        spans.append({"name": "rerank", "ms": ms(t0), "detail": f"bge-reranker-base pada {TOP_RETRIEVE} chunk, RRF dengan hybrid, top {TOP_CONTEXT}"})

        ids = [corpus[i]["id"] for i in context_idx]
        prompt = PROMPTS[version].format(context=context_of(corpus, ids), question=q["question"])
        answer, n_in, n_out, ttft, total = generate(prompt, 200)
        spans.append({"name": "generate", "ms": total, "ttft_ms": ttft, "tokens_in": n_in, "tokens_out": n_out})
        records.append({"id": q["id"], "context_ids": ids, "answer": answer, "spans": spans})
        print(q["id"], version, [s["ms"] for s in spans], repr(answer[:100]), flush=True)
    TMP.mkdir(exist_ok=True)
    (TMP / "hardware.json").write_text(json.dumps({"hardware": hardware()}), encoding="utf-8")
    (TMP / f"gen-{version}.json").write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")


def judge(version: str) -> None:
    queries, corpus, _ = load()
    qs = {q["id"]: q for q in queries}
    generate = load_lm(JUDGE_MODEL)
    out = {}
    for r in json.loads((TMP / f"gen-{version}.json").read_text(encoding="utf-8")):
        prompt = JUDGE_PROMPT.format(question=qs[r["id"]]["question"], context=context_of(corpus, r["context_ids"]), answer=r["answer"])
        text, _, _, _, total = generate(prompt, 6)
        label = next((w for w in ("BENAR", "SALAH", "MENOLAK") if w in text.upper()), "TIDAK_JELAS")
        out[r["id"]] = {"label": label, "raw": text, "ms": total}
        print(r["id"], version, label, flush=True)
    (TMP / f"judge-{version}.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


def merge() -> None:
    queries, _, _ = load()
    runs = {}
    for v in PROMPTS:
        gens = {r["id"]: r for r in json.loads((TMP / f"gen-{v}.json").read_text(encoding="utf-8"))}
        judged = json.loads((TMP / f"judge-{v}.json").read_text(encoding="utf-8"))
        runs[v] = {qid: {**gens[qid], "judge": judged[qid]} for qid in gens}
    questions = [{k: q[k] for k in ("id", "question", "style", "answerable", "gold")} for q in queries]
    data = {
        "generator": GEN_MODEL,
        "judge": JUDGE_MODEL,
        "reranker": RERANKER,
        "hardware": json.loads((TMP / "hardware.json").read_text(encoding="utf-8"))["hardware"],
        "prompts": PROMPTS,
        "judge_prompt": JUDGE_PROMPT,
        "questions": questions,
        "runs": runs,
    }
    (ROOT / "public" / "data" / "llmops.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    {"gen": lambda: gen(sys.argv[2]), "judge": lambda: judge(sys.argv[2]), "merge": merge}[sys.argv[1]]()
