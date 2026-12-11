"""LLM-as-judge untuk jawaban: apakah setiap klaim didukung konteks (faithfulness), dan apakah sesuai acuan."""

import json
from collections.abc import Callable

FAITHFULNESS = """Kamu penilai yang ketat. Pecah JAWABAN jadi klaim-klaim faktual, lalu tandai setiap klaim
"didukung" jika tertulis atau tersirat jelas di KONTEKS, dan "tidak didukung" jika tidak.
Balas hanya dengan JSON: {{"claims": [{{"claim": "...", "supported": true}}]}}

KONTEKS:
{context}

JAWABAN:
{answer}"""

CORRECTNESS = """Bandingkan JAWABAN dengan JAWABAN ACUAN untuk PERTANYAAN yang sama.
Nilai 1 jika maknanya sama atau JAWABAN benar dengan kata lain, 0 jika salah atau tidak lengkap.
Balas hanya dengan JSON: {{"score": 0 atau 1, "reason": "..."}}

PERTANYAAN: {question}
JAWABAN ACUAN: {reference}
JAWABAN: {answer}"""


def _json(text: str) -> dict:
    start, end = text.find("{"), text.rfind("}")
    return json.loads(text[start : end + 1])


def faithfulness(answer: str, context: str, llm: Callable[[str], str]) -> float:
    """Bagian klaim yang didukung konteks. Jawaban tanpa klaim (misalnya penolakan) dianggap 1."""
    claims = _json(llm(FAITHFULNESS.format(context=context, answer=answer)))["claims"]
    return sum(c["supported"] for c in claims) / len(claims) if claims else 1.0


def correctness(question: str, answer: str, reference: str, llm: Callable[[str], str]) -> int:
    return int(_json(llm(CORRECTNESS.format(question=question, reference=reference, answer=answer)))["score"])
