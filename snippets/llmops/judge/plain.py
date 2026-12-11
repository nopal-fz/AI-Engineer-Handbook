"""LLM-as-judge dengan rubrik, lalu kalibrasi terhadap label manusia."""

from collections import Counter
from collections.abc import Callable

LABELS = ("BENAR", "SALAH", "MENOLAK")

RUBRIC = (
    "Kamu penilai jawaban. Pilih satu label:\n"
    "BENAR: menjawab pertanyaan dan semua isinya didukung konteks.\n"
    "SALAH: ada isi yang tidak didukung konteks, atau tidak menjawab.\n"
    "MENOLAK: menyatakan informasinya tidak ditemukan.\n\n"
    "Pertanyaan: {question}\nKonteks: {context}\nJawaban: {answer}\n\n"
    "Balas satu kata: BENAR, SALAH, atau MENOLAK."
)


def judge(question: str, context: str, answer: str, llm: Callable[[str], str]) -> str:
    text = llm(RUBRIC.format(question=question, context=context, answer=answer)).upper()
    # Model kadang menambah penjelasan. Ambil label pertama yang muncul, atau tandai tidak jelas.
    hits = sorted((text.find(lab), lab) for lab in LABELS if lab in text)
    return hits[0][1] if hits else "TIDAK_JELAS"


def confusion(human: list[str], model: list[str]) -> dict[tuple[str, str], int]:
    return dict(Counter(zip(human, model)))


def cohen_kappa(human: list[str], model: list[str]) -> float:
    """Kesepakatan di atas kebetulan: 1 sempurna, 0 sama dengan menebak sesuai proporsi label."""
    n = len(human)
    observed = sum(h == m for h, m in zip(human, model)) / n
    ch, cm = Counter(human), Counter(model)
    expected = sum(ch[k] * cm[k] for k in set(ch) | set(cm)) / n**2
    return 1.0 if expected == 1 else (observed - expected) / (1 - expected)


def pairwise_with_swap(question: str, a: str, b: str, llm: Callable[[str], str]) -> str:
    """Bandingkan dua jawaban dua kali dengan urutan ditukar. Kalau hasilnya berlawanan, itu bias posisi, bukan preferensi."""
    first = llm(f"Pertanyaan: {question}\nJawaban 1: {a}\nJawaban 2: {b}\nMana yang lebih baik? Balas 1 atau 2.").strip()
    second = llm(f"Pertanyaan: {question}\nJawaban 1: {b}\nJawaban 2: {a}\nMana yang lebih baik? Balas 1 atau 2.").strip()
    if first == "1" and second == "2":
        return "a"
    if first == "2" and second == "1":
        return "b"
    return "seri"
