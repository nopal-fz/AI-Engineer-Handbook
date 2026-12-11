"""Loop agent tanpa framework: model memilih tool, kita jalankan, hasilnya dikembalikan, berulang."""

from collections.abc import Callable

# llm(messages, tools) -> {"content": str} atau {"tool_calls": [{"name": ..., "arguments": {...}}]}
LLM = Callable[[list[dict], list[dict]], dict]


def run_agent(task: str, llm: LLM, tools: dict[str, Callable], schemas: list[dict], system: str = "", max_steps: int = 5) -> dict:
    messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": task}]
    trace = []
    for step in range(max_steps):
        reply = llm(messages, schemas)
        calls = reply.get("tool_calls") or []
        if not calls:  # tidak ada tool yang dipanggil = model menjawab
            trace.append({"type": "answer", "content": reply.get("content", "")})
            return {"answer": reply.get("content", ""), "steps": step + 1, "trace": trace}
        messages.append({"role": "assistant", "tool_calls": calls})
        for c in calls:
            fn = tools.get(c["name"])
            result = fn(**c["arguments"]) if fn else f"error: tool {c['name']!r} tidak ada"
            trace += [{"type": "tool_call", **c}, {"type": "tool_result", "name": c["name"], "content": str(result)}]
            messages.append({"role": "tool", "name": c["name"], "content": str(result)})
    # Batas langkah wajib ada: tanpa batas, model yang bingung bisa memanggil tool selamanya.
    return {"answer": None, "steps": max_steps, "trace": trace + [{"type": "stopped"}]}
