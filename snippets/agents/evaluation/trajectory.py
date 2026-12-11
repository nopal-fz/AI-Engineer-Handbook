"""Evaluasi agent dari jejaknya: tool yang dipakai dibanding yang diharapkan, jumlah langkah, dan error."""


def tool_metrics(trace: list[dict], expected: list[str]) -> dict:
    used = [s["name"] for s in trace if s["type"] == "tool_call"]
    used_set, exp_set = set(used), set(expected)
    precision = len(used_set & exp_set) / len(used_set) if used_set else float(not exp_set)
    recall = len(used_set & exp_set) / len(exp_set) if exp_set else float(not used_set)
    return {
        "tools_used": used,
        "tool_precision": precision,  # bagian tool yang dipakai yang memang perlu
        "tool_recall": recall,  # bagian tool yang perlu yang benar-benar dipakai
        "tool_errors": sum(1 for s in trace if s["type"] == "tool_result" and str(s["content"]).startswith("error")),
        "calls": len(used),
        "finished": any(s["type"] == "answer" for s in trace),
    }
