"""Generation tanpa framework: prompt bernomor, sitasi, jalan keluar "tidak ditemukan", dan cek sitasi."""

import re
from collections.abc import Callable

NOT_FOUND = "Tidak ditemukan di pedoman."

PROMPT = """Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.
Aturan:
1. Jawab hanya berdasarkan konteks di bawah.
2. Sebutkan nomor sumber dalam kurung siku, misalnya [1].
3. Jika jawabannya tidak ada di konteks, jawab persis: "{not_found}"

Konteks:
{context}

Pertanyaan: {question}
Jawaban:"""


def format_context(chunks: list[dict]) -> str:
    """Beri nomor setiap chunk dan sertakan bagian serta halamannya, supaya bisa disitasi."""
    return "\n\n".join(f"[{n}] ({c['section']}, hlm. {c['page']})\n{c['text']}" for n, c in enumerate(chunks, 1))


def build_prompt(question: str, chunks: list[dict]) -> str:
    return PROMPT.format(not_found=NOT_FOUND, context=format_context(chunks), question=question)


def citations(answer: str) -> list[int]:
    return sorted({int(n) for n in re.findall(r"\[(\d+)\]", answer)})


def check(answer: str, n_chunks: int) -> dict:
    """Cek murah sebelum jawaban dikirim: menolak, sitasi ada, dan nomornya valid."""
    cited = citations(answer)
    return {
        "abstained": NOT_FOUND.lower().rstrip(".") in answer.lower(),
        "cited": cited,
        "invalid_citations": [n for n in cited if not 1 <= n <= n_chunks],
    }


def answer(question: str, chunks: list[dict], llm: Callable[[str], str]) -> dict:
    text = llm(build_prompt(question, chunks)).strip()
    return {"answer": text, **check(text, len(chunks))}
