"""Agents chapters 1 and 2: tool schemas, validation, execution, and the agent loop."""

from langchain_core.messages import AIMessage

from snippets.agents.react import langgraph_version as lg_agent
from snippets.agents.react import plain as loop
from snippets.agents.tool_calling import langchain_version as lc_tools
from snippets.agents.tool_calling import llamaindex_version as li_tools
from snippets.agents.tool_calling import plain as tools
from tests.snippets.agents.conftest import ToolFakeChat


def test_plain_schema_validation_and_execution():
    s = tools.schema(tools.sisa_semester)["function"]
    assert s["parameters"]["required"] == ["semester_sekarang"]
    assert s["parameters"]["properties"]["batas"]["type"] == "integer"
    assert tools.execute({"name": "sisa_semester", "arguments": {"semester_sekarang": 9}}) == "5"
    assert "wajib" in tools.execute({"name": "sisa_semester", "arguments": {}})
    assert "harus integer" in tools.execute({"name": "sisa_semester", "arguments": {"semester_sekarang": "9"}})
    assert "tidak ada" in tools.execute({"name": "hapus_data", "arguments": {}})
    assert tools.execute({"name": "sisa_semester", "arguments": '{"semester_sekarang": 10}'}) == "4"


def test_langchain_runs_the_tool_call_from_the_model():
    model = ToolFakeChat(responses=[AIMessage("", tool_calls=[{"name": "sisa_semester", "args": {"semester_sekarang": 9}, "id": "c1"}])])
    msgs = lc_tools.ask(model, "Saya semester 9, sisa berapa?")
    assert msgs[-1].content == "5" and msgs[-1].tool_call_id == "c1"


def test_llamaindex_tool_schema_and_call():
    schema = li_tools.openai_schema()
    assert schema["function"]["name"] == "sisa_semester"
    assert "semester_sekarang" in schema["function"]["parameters"]["required"]
    assert li_tools.run({"semester_sekarang": 9}) == "5"


def test_plain_loop_calls_tools_then_answers_and_respects_max_steps():
    script = iter([
        {"tool_calls": [{"name": "kurang", "arguments": {"a": 14, "b": 9}}]},
        {"content": "Sisa 5 semester."},
    ])
    out = loop.run_agent("sisa?", lambda m, s: next(script), {"kurang": lambda a, b: a - b}, [])
    assert out["answer"] == "Sisa 5 semester." and out["steps"] == 2
    assert [t["type"] for t in out["trace"]] == ["tool_call", "tool_result", "answer"]

    always = lambda m, s: {"tool_calls": [{"name": "kurang", "arguments": {"a": 1, "b": 1}}]}
    stuck = loop.run_agent("?", always, {"kurang": lambda a, b: a - b}, [], max_steps=3)
    assert stuck["answer"] is None and stuck["trace"][-1]["type"] == "stopped"


def test_langgraph_react_agent_runs_the_calculator_and_rejects_code():
    model = ToolFakeChat(responses=[
        AIMessage("", tool_calls=[{"name": "kalkulator", "args": {"ekspresi": "14 - 9"}, "id": "c1"}]),
        AIMessage("Sisa 5 semester."),
    ])
    agent = lg_agent.build(model)
    state = agent.invoke({"messages": [("user", "sisa?")]})
    tool_msgs = [m for m in state["messages"] if m.type == "tool"]
    assert tool_msgs[0].content == "5" and state["messages"][-1].content == "Sisa 5 semester."
    assert lg_agent.kalkulator.invoke({"ekspresi": "__import__('os')"}).startswith("error")
    assert lg_agent.kalkulator.invoke({"ekspresi": "9**9**9"}).startswith("error")
