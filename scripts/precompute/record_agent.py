"""Record real agent trajectories for the Agents module.

Qwen2.5 Instruct models (1.5B and 3B) get two tools, a search over the handbook chunks (the
same hybrid retrieval as the RAG module) and a calculator, and run a tool-calling loop of at
most MAX_STEPS model calls per task. Three runs: 1.5B with a plain system prompt, 1.5B with
an explicit "search first" rule, and 3B with that rule. Every message is saved: tool calls with their arguments,
tool results, and the final answer. Greedy decoding, so reruns give the same trajectory.

    pip install torch transformers numpy
    python scripts/precompute/record_agent.py
"""

import ast
import gc
import json
import operator
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from record_llm import hybrid_top  # noqa: E402  same retrieval as the RAG module

ROOT = Path(__file__).resolve().parents[2]
MAX_STEPS = 5

SYSTEM = (
    "Kamu asisten akademik UNESA. Pakai tool cari_pedoman untuk fakta tentang aturan akademik, "
    "dan tool kalkulator untuk hitungan. Jawab dalam bahasa Indonesia. Jika pedoman tidak memuat "
    'jawabannya, katakan "Tidak ditemukan di pedoman."'
)

# Same assistant with an explicit rule. The first recording showed the 1.5B model answering
# rule questions from memory instead of calling the search tool.
SYSTEM_STRICT = SYSTEM + (
    " Aturan wajib: untuk setiap pertanyaan tentang aturan akademik, panggil cari_pedoman dulu sebelum menjawab. "
    "Jangan menjawab aturan dari ingatanmu. Untuk hitungan, panggil kalkulator."
)

RUNS = [
    {"id": "1.5b-biasa", "model": "Qwen/Qwen2.5-1.5B-Instruct", "prompt": "biasa", "system": SYSTEM},
    {"id": "1.5b-ketat", "model": "Qwen/Qwen2.5-1.5B-Instruct", "prompt": "ketat", "system": SYSTEM_STRICT},
    {"id": "3b-ketat", "model": "Qwen/Qwen2.5-3B-Instruct", "prompt": "ketat", "system": SYSTEM_STRICT},
]

TASKS = [
    {"id": "t1", "task": "Saya mahasiswa S-1 semester 9. Berapa semester lagi sisa masa studi maksimal saya?", "expected_tools": ["cari_pedoman", "kalkulator"]},
    {"id": "t2", "task": "Kalau saya mengambil 20 sks tiap semester, minimal berapa semester untuk memenuhi beban belajar minimal S-1?", "expected_tools": ["cari_pedoman", "kalkulator"]},
    {"id": "t3", "task": "Berapa lama maksimal cuti akademik, dan apakah boleh diambil di semester 1?", "expected_tools": ["cari_pedoman"]},
    {"id": "t4", "task": "Apa gelar lulusan S-1 Sains Data di UNESA?", "expected_tools": ["cari_pedoman"]},
    {"id": "t5", "task": "Halo, kamu bisa bantu apa saja?", "expected_tools": []},
    {"id": "t6", "task": "Berapa 37 kali 4 dikurangi 19?", "expected_tools": ["kalkulator"]},
]

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "cari_pedoman",
            "description": "Cari potongan Pedoman Akademik UNESA 2024 yang relevan dengan kueri.",
            "parameters": {
                "type": "object",
                "properties": {"kueri": {"type": "string", "description": "kata kunci atau pertanyaan"}},
                "required": ["kueri"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "kalkulator",
            "description": "Hitung ekspresi aritmetika, misalnya 14 - 9 atau 144 / 20.",
            "parameters": {
                "type": "object",
                "properties": {"ekspresi": {"type": "string"}},
                "required": ["ekspresi"],
            },
        },
    },
]

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.USub: operator.neg}


def calc(expr: str) -> str:
    """Arithmetic only: numbers, + - * / and parentheses. Anything else is refused."""

    def ev(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            return OPS[type(node.op)](ev(node.left), ev(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
            return OPS[type(node.op)](ev(node.operand))
        raise ValueError("ekspresi tidak didukung")

    try:
        value = ev(ast.parse(expr, mode="eval").body)
        return str(round(value, 4))
    except Exception as exc:  # report the error back to the model, like a real tool would
        return f"error: {exc}"


def parse_tool_calls(text: str) -> list[dict]:
    calls = []
    for raw in re.findall(r"<tool_call>\s*(\{.*?\})\s*</tool_call>", text, flags=re.S):
        try:
            obj = json.loads(raw)
            calls.append({"name": obj.get("name"), "arguments": obj.get("arguments", {})})
        except json.JSONDecodeError:
            calls.append({"name": None, "arguments": {}, "error": "JSON tidak valid", "raw": raw})
    return calls


def main() -> None:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    emb = json.loads((ROOT / "public" / "data" / "embeddings.json").read_text(encoding="utf-8"))
    corpus = json.loads((ROOT / "public" / "data" / "corpus.json").read_text(encoding="utf-8"))["chunks"]
    vecs = np.asarray([c["vec"] for c in emb["chunks"]])
    from sentence_transformers import SentenceTransformer

    embedder = SentenceTransformer("intfloat/multilingual-e5-small")

    def search(query: str) -> str:
        qvec = embedder.encode([f"query: {query}"], normalize_embeddings=True)[0]
        top = hybrid_top(query, list(qvec), corpus, vecs, 2)
        return "\n\n".join(f"[{corpus[i]['section']}, hlm. {corpus[i]['pages'][0]}]\n{corpus[i]['text'][:900]}" for i in top)

    def run_tool(name: str | None, args: dict) -> str:
        if name == "cari_pedoman":
            return search(str(args.get("kueri", "")))
        if name == "kalkulator":
            return calc(str(args.get("ekspresi", "")))
        return f"error: tool {name!r} tidak ada"

    runs = []
    for run in RUNS:
        if not runs or runs[-1]["model"] != run["model"]:
            model = tok = None
            gc.collect()
            tok = AutoTokenizer.from_pretrained(run["model"])
            model = AutoModelForCausalLM.from_pretrained(run["model"], torch_dtype=torch.float32)
            model.eval()
        runs.append({**run, "records": record_tasks(tok, model, run["system"], run_tool, torch)})

    out = ROOT / "public" / "data" / "agent-traces.json"
    out.write_text(json.dumps({"max_steps": MAX_STEPS, "tools": TOOLS, "runs": runs}, ensure_ascii=False, indent=1), encoding="utf-8")


def record_tasks(tok, model, system: str, run_tool, torch) -> list[dict]:
    records = []
    for t in TASKS:
        messages = [{"role": "system", "content": system}, {"role": "user", "content": t["task"]}]
        steps = []
        for _ in range(MAX_STEPS):
            enc = tok.apply_chat_template(messages, tools=TOOLS, add_generation_prompt=True, return_tensors="pt", return_dict=True)
            with torch.no_grad():
                out = model.generate(**enc, max_new_tokens=320, do_sample=False)
            text = tok.decode(out[0, enc["input_ids"].shape[1] :], skip_special_tokens=True).strip()
            calls = parse_tool_calls(text)
            if not calls:
                steps.append({"type": "answer", "content": text})
                messages.append({"role": "assistant", "content": text})
                break
            messages.append({"role": "assistant", "content": "", "tool_calls": [{"type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}} for c in calls]})
            for c in calls:
                result = run_tool(c["name"], c["arguments"])
                steps.append({"type": "tool_call", "name": c["name"], "arguments": c["arguments"], **({"error": c["error"]} if "error" in c else {})})
                steps.append({"type": "tool_result", "name": c["name"], "content": result})
                messages.append({"role": "tool", "name": c["name"], "content": result})
            print(t["id"], [s["type"] for s in steps], flush=True)
        else:
            steps.append({"type": "stopped", "content": f"Berhenti setelah {MAX_STEPS} langkah."})
        records.append({**t, "steps": steps})
        print(t["id"], json.dumps(steps[-1], ensure_ascii=False)[:200], flush=True)
    return records


if __name__ == "__main__":
    main()
