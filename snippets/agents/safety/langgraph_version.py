"""Human-in-the-loop di LangGraph: interrupt() menghentikan graf, Command(resume=...) melanjutkannya."""

from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict, total=False):
    action: dict
    result: str


def build(execute):
    def review(s: State) -> State:
        decision = interrupt({"minta_persetujuan": s["action"]})  # graf berhenti di sini
        return {"result": execute(s["action"]) if decision == "setuju" else "dibatalkan oleh pengguna"}

    g = StateGraph(State)
    g.add_node("review", review)
    g.add_edge(START, "review")
    g.add_edge("review", END)
    return g.compile(checkpointer=InMemorySaver())  # checkpointer wajib supaya bisa dilanjutkan


def propose(app, thread: str, action: dict) -> dict:
    return app.invoke({"action": action}, config={"configurable": {"thread_id": thread}})


def decide(app, thread: str, decision: str) -> dict:
    return app.invoke(Command(resume=decision), config={"configurable": {"thread_id": thread}})
