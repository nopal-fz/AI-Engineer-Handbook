"""Lima pola workflow LLM (Anthropic, 2024) dalam Python biasa. llm(prompt) -> str."""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

LLM = Callable[[str], str]


def prompt_chaining(question: str, llm: LLM) -> str:
    """Langkah tetap berurutan; output satu langkah jadi input langkah berikutnya."""
    formal = llm(f"Tulis ulang jadi pertanyaan formal: {question}")
    draft = llm(f"Jawab singkat: {formal}")
    return llm(f"Periksa dan rapikan jawaban ini: {draft}")


def routing(question: str, llm: LLM, handlers: dict[str, Callable[[str], str]]) -> str:
    """Klasifikasikan dulu, lalu serahkan ke penangan yang sesuai."""
    label = llm(f"Kategori pertanyaan ini ({', '.join(handlers)}), jawab satu kata: {question}").strip().lower()
    return handlers.get(label, handlers[next(iter(handlers))])(question)


def parallelization(question: str, llm: LLM, n: int = 3) -> list[str]:
    """Kerjakan beberapa bagian atau beberapa percobaan sekaligus, lalu gabungkan."""
    with ThreadPoolExecutor(max_workers=n) as pool:
        return list(pool.map(lambda i: llm(f"[percobaan {i + 1}] {question}"), range(n)))


def orchestrator_workers(task: str, llm: LLM) -> str:
    """Orkestrator memecah tugas secara dinamis; worker mengerjakan; hasilnya disatukan."""
    subtasks = [s.strip("- ").strip() for s in llm(f"Pecah jadi subtugas, satu per baris: {task}").splitlines() if s.strip()]
    results = [llm(f"Kerjakan: {s}") for s in subtasks]
    return llm("Gabungkan hasil berikut:\n" + "\n".join(results))


def evaluator_optimizer(task: str, llm: LLM, max_rounds: int = 3) -> str:
    """Satu LLM menulis, satu menilai; ulangi sampai lolos atau batas putaran."""
    draft = llm(f"Kerjakan: {task}")
    for _ in range(max_rounds):
        verdict = llm(f"Nilai jawaban ini untuk tugas '{task}'. Balas LOLOS atau saran perbaikan: {draft}")
        if verdict.strip().upper().startswith("LOLOS"):
            break
        draft = llm(f"Perbaiki jawaban berdasarkan saran '{verdict}': {draft}")
    return draft
