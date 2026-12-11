"""Planning dan refleksi: buat rencana dulu lalu eksekusi, atau kritik hasil sendiri lalu perbaiki."""

from collections.abc import Callable

LLM = Callable[[str], str]


def plan_and_execute(task: str, llm: LLM, execute: Callable[[str], str], max_steps: int = 5) -> dict:
    plan = [s.strip("-0123456789. ").strip() for s in llm(f"Buat rencana langkah demi langkah, satu per baris: {task}").splitlines() if s.strip()]
    results = []
    for step in plan[:max_steps]:
        results.append({"step": step, "result": execute(step)})
    answer = llm(f"Tugas: {task}\nHasil tiap langkah: {results}\nTulis jawaban akhir.")
    return {"plan": plan, "results": results, "answer": answer}


def reflexion(task: str, llm: LLM, check: Callable[[str], str | None], max_tries: int = 3) -> dict:
    """check(jawaban) mengembalikan None kalau lolos, atau pesan kesalahan (misalnya dari test atau validator)."""
    notes: list[str] = []
    answer = ""
    for attempt in range(1, max_tries + 1):
        answer = llm(f"Tugas: {task}\nCatatan dari percobaan sebelumnya: {notes}")
        problem = check(answer)
        if problem is None:
            return {"answer": answer, "attempts": attempt, "notes": notes}
        notes.append(llm(f"Jawaban '{answer}' gagal karena: {problem}. Tulis satu pelajaran untuk percobaan berikutnya."))
    return {"answer": answer, "attempts": max_tries, "notes": notes}
