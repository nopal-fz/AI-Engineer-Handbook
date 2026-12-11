"""Multi-agent pola supervisor: satu agen memilih agen spesialis berikutnya, sampai selesai."""

from collections.abc import Callable

Agent = Callable[[str, list[dict]], str]


def supervisor(task: str, route: Callable[[str, list[dict]], str], agents: dict[str, Agent], max_turns: int = 6) -> dict:
    """route(task, history) mengembalikan nama agen berikutnya, atau "SELESAI"."""
    history: list[dict] = []
    for _ in range(max_turns):
        nxt = route(task, history)
        if nxt == "SELESAI" or nxt not in agents:
            break
        history.append({"agent": nxt, "output": agents[nxt](task, history)})
    return {"history": history, "answer": history[-1]["output"] if history else None}
