"""Agents chapters 3 to 8: workflows, memory, planning, multi-agent, MCP, safety, trajectory metrics."""

import asyncio

from langchain_core.messages import AIMessage

from snippets.agents.evaluation import trajectory
from snippets.agents.memory import langgraph_version as lg_memory
from snippets.agents.memory import plain as memory
from snippets.agents.multi_agent import mcp_server
from snippets.agents.multi_agent import plain as multi
from snippets.agents.planning import plain as planning
from snippets.agents.safety import langgraph_version as lg_safety
from snippets.agents.safety import plain as safety
from snippets.agents.workflows import plain as wf


def echo(prompt: str) -> str:
    return f"<{prompt[:20]}>"


def test_workflow_patterns():
    assert wf.prompt_chaining("q", echo).startswith("<Periksa")
    handlers = {"akademik": lambda q: "A", "keuangan": lambda q: "K"}
    assert wf.routing("ukt?", lambda p: "keuangan", handlers) == "K"
    assert wf.routing("?", lambda p: "lain", handlers) == "A"  # unknown label falls back to the first handler
    assert len(wf.parallelization("q", echo, n=3)) == 3
    assert wf.orchestrator_workers("t", lambda p: "- a\n- b" if p.startswith("Pecah") else "x").startswith("x")
    rounds = iter(["draf 1", "kurang sitasi", "draf 2", "LOLOS"])
    assert wf.evaluator_optimizer("t", lambda p: next(rounds)) == "draf 2"


def test_memory_window_and_summary():
    msgs = [{"role": "system", "content": "s"}] + [{"role": "user", "content": str(i)} for i in range(10)]
    w = memory.sliding_window(msgs, keep=3)
    assert [m["content"] for m in w] == ["s", "7", "8", "9"]
    s = memory.summarize_old(msgs, keep=2, llm=lambda p: "nama: Naufal")
    assert s[1]["content"].endswith("nama: Naufal") and len(s) == 4


def test_langgraph_checkpointer_keeps_history_per_thread():
    app = lg_memory.build(lambda messages: AIMessage(f"pesan ke-{len(messages)}"))
    assert lg_memory.say(app, "a", "halo") == "pesan ke-1"
    assert lg_memory.say(app, "a", "lagi") == "pesan ke-3"  # history: user, ai, user
    assert lg_memory.say(app, "b", "halo") == "pesan ke-1"  # a different thread starts empty


def test_plan_and_reflexion():
    llm = lambda p: "1. cari aturan\n2. hitung" if p.startswith("Buat rencana") else "jawaban"
    out = planning.plan_and_execute("t", llm, execute=lambda s: f"ok:{s}")
    assert out["plan"] == ["cari aturan", "hitung"] and out["results"][1]["result"] == "ok:hitung"
    tries = iter(["salah", "pelajaran", "benar"])
    r = planning.reflexion("t", lambda p: next(tries), check=lambda a: None if a == "benar" else "keliru")
    assert r["attempts"] == 2 and r["notes"] == ["pelajaran"]


def test_supervisor_routes_until_done():
    order = iter(["peneliti", "penulis", "SELESAI"])
    agents = {"peneliti": lambda t, h: "fakta", "penulis": lambda t, h: f"jawaban dari {h[-1]['output']}"}
    out = multi.supervisor("t", lambda t, h: next(order), agents)
    assert [h["agent"] for h in out["history"]] == ["peneliti", "penulis"] and out["answer"] == "jawaban dari fakta"


def test_mcp_server_lists_and_calls_tools():
    async def run():
        names = {t.name for t in await mcp_server.server.list_tools()}
        found = await mcp_server.server.call_tool("cari_pedoman", {"kueri": "cuti akademik"})
        total = await mcp_server.server.call_tool("kalkulator", {"a": 14, "b": 9, "operasi": "kurang"})
        return names, found, total

    names, found, total = asyncio.run(run())
    assert names == {"cari_pedoman", "kalkulator"}
    assert "H. Status Cuti Akademik" in found.content[0].text
    assert float(total.content[0].text) == 5


def test_guarded_execution_and_budget():
    tools = {"kalkulator": lambda a: a, "kirim_email": lambda to: "terkirim", "hapus": lambda: "x"}
    assert safety.guarded_execute({"name": "kalkulator", "arguments": {"a": 1}}, tools, approve=lambda c: False) == "1"
    assert "persetujuan" in safety.guarded_execute({"name": "kirim_email", "arguments": {"to": "x"}}, tools, approve=lambda c: False)
    assert safety.guarded_execute({"name": "kirim_email", "arguments": {"to": "x"}}, tools, approve=lambda c: True) == "terkirim"
    assert "tidak ada di daftar" in safety.guarded_execute({"name": "hapus", "arguments": {}}, tools, approve=lambda c: True)
    b = safety.Budget(max_steps=2)
    assert b.spend(10) and b.spend(10) and not b.spend(10)


def test_langgraph_interrupt_waits_for_a_human():
    app = lg_safety.build(lambda action: f"dikirim ke {action['to']}")
    first = lg_safety.propose(app, "t1", {"to": "dosen"})
    assert "__interrupt__" in first
    assert lg_safety.decide(app, "t1", "setuju")["result"] == "dikirim ke dosen"
    lg_safety.propose(app, "t2", {"to": "dosen"})
    assert lg_safety.decide(app, "t2", "tolak")["result"] == "dibatalkan oleh pengguna"


def test_trajectory_metrics():
    trace = [
        {"type": "tool_call", "name": "cari_pedoman"},
        {"type": "tool_result", "name": "cari_pedoman", "content": "..."},
        {"type": "tool_call", "name": "cari_pedoman"},
        {"type": "tool_result", "name": "cari_pedoman", "content": "error: x"},
        {"type": "answer", "content": "..."},
    ]
    m = trajectory.tool_metrics(trace, ["cari_pedoman", "kalkulator"])
    assert m["tool_precision"] == 1 and m["tool_recall"] == 0.5 and m["tool_errors"] == 1 and m["calls"] == 2
    assert trajectory.tool_metrics([{"type": "answer", "content": "halo"}], [])["tool_precision"] == 1
