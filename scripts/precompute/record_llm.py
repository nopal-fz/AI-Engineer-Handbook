"""Record real LLM answers for the Chapter 8 prompt builder.

Six golden-set questions (three answerable, three not) are answered with three prompt templates:
a strict grounded prompt with citations and permission to abstain, a grounded prompt without
that permission, and no context at all. Contexts are the top-3 chunks of the same hybrid retrieval
the site uses (e5 cosine + BM25, fused with RRF, k = 60). Greedy decoding, so a rerun gives the
same text. Runs in GitHub Actions because it downloads the model.

    pip install torch transformers numpy
    python scripts/precompute/record_llm.py
"""

import json
import math
import re
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
MODEL = "Qwen/Qwen2.5-1.5B-Instruct"
QUESTIONS = ["a08", "a19", "a52", "u02", "u14", "u01"]
TOP_K = 3

TEMPLATES = {
    "strict": (
        "Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.\n"
        "Aturan:\n"
        "1. Jawab hanya berdasarkan konteks di bawah.\n"
        "2. Sebutkan nomor sumber dalam kurung siku, misalnya [1].\n"
        '3. Jika jawabannya tidak ada di konteks, jawab persis: "Tidak ditemukan di pedoman."\n\n'
        "Konteks:\n{context}\n\nPertanyaan: {question}\nJawaban:"
    ),
    "no_abstain": "Konteks:\n{context}\n\nBerdasarkan konteks di atas, jawab pertanyaan berikut.\nPertanyaan: {question}\nJawaban:",
    "closed_book": "Jawab pertanyaan berikut tentang Universitas Negeri Surabaya (UNESA).\nPertanyaan: {question}\nJawaban:",
}

STOPWORDS = set(
    (
        "yang dan di ke dari untuk dengan adalah ini itu pada atau dalam oleh akan tidak ada juga sebagai "
        "bisa dapat telah sudah harus jika kalau apa apakah bagaimana berapa kapan siapa mana gimana "
        "saya gw gue aku kamu dia kami kita mereka nya ga gak nggak tidak bukan pun lah kah tah sih dong "
        "yg dgn utk tsb para setiap secara serta maupun bagi tentang antara hingga sampai sesuai tersebut"
    ).split()
)


def tokenize(text: str) -> list[str]:
    return [t for t in re.findall(r"[^\W_]+", text.lower()) if len(t) > 1 and t not in STOPWORDS]


def bm25(docs: list[list[str]], query: list[str], k1: float = 1.5, b: float = 0.75) -> list[float]:
    n = len(docs)
    avg = sum(map(len, docs)) / n
    df: dict[str, int] = {}
    for d in docs:
        for t in set(d):
            df[t] = df.get(t, 0) + 1
    out = []
    for d in docs:
        s = 0.0
        for t in query:
            tf = d.count(t)
            if tf:
                idf = math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5))
                s += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(d) / avg))
        out.append(s)
    return out


def rank(scores) -> list[int]:
    return sorted(range(len(scores)), key=lambda i: (-scores[i], i))


def hybrid_top(question: str, qvec: list[float], chunks: list[dict], vecs: np.ndarray, k: int) -> list[int]:
    dense = rank(list(vecs @ np.asarray(qvec)))
    sparse = rank(bm25([tokenize(c["text"]) for c in chunks], tokenize(question)))
    rrf = [0.0] * len(chunks)
    for ranking in (dense, sparse):
        for pos, i in enumerate(ranking):
            rrf[i] += 1 / (60 + pos + 1)
    return rank(rrf)[:k]


def main() -> None:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    emb = json.loads((ROOT / "public" / "data" / "embeddings.json").read_text(encoding="utf-8"))
    corpus = json.loads((ROOT / "public" / "data" / "corpus.json").read_text(encoding="utf-8"))["chunks"]
    vecs = np.asarray([c["vec"] for c in emb["chunks"]])
    queries = {q["id"]: q for q in emb["queries"]}

    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, torch_dtype=torch.float32)
    model.eval()

    def generate(prompt: str) -> str:
        messages = [{"role": "user", "content": prompt}]
        enc = tok.apply_chat_template(messages, add_generation_prompt=True, return_tensors="pt", return_dict=True)
        with torch.no_grad():
            out = model.generate(**enc, max_new_tokens=160, do_sample=False)
        return tok.decode(out[0, enc["input_ids"].shape[1] :], skip_special_tokens=True).strip()

    records = []
    for qid in QUESTIONS:
        q = queries[qid]
        top = hybrid_top(q["question"], q["vec"], corpus, vecs, TOP_K)
        context = "\n\n".join(f"[{n}] ({corpus[i]['section']}, hlm. {corpus[i]['pages'][0]})\n{corpus[i]['text']}" for n, i in enumerate(top, 1))
        outputs = {}
        for name, template in TEMPLATES.items():
            prompt = template.format(context=context, question=q["question"])
            outputs[name] = generate(prompt)
            print(qid, name, repr(outputs[name][:120]), flush=True)
        records.append(
            {
                "id": qid,
                "question": q["question"],
                "answerable": q["answerable"],
                "gold": q["gold"],
                "context_ids": [corpus[i]["id"] for i in top],
                "outputs": outputs,
            }
        )

    out = ROOT / "public" / "data" / "generations.json"
    out.write_text(
        json.dumps({"model": MODEL, "top_k": TOP_K, "templates": TEMPLATES, "records": records}, ensure_ascii=False, indent=1),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
