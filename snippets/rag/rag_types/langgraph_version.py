"""Corrective RAG sebagai graf LangGraph: retrieve -> grade -> (generate | rewrite -> retrieve | abstain)."""

from collections.abc import Callable
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

NOT_FOUND = "Tidak ditemukan di pedoman."


class State(TypedDict, total=False):
    question: str
    query: str
    docs: list[str]
    relevant: list[str]
    rewrites: int
    answer: str


def build_graph(
    retrieve: Callable[[str], list[str]],
    is_relevant: Callable[[str, str], bool],
    rewrite: Callable[[str], str],
    generate: Callable[[str, list[str]], str],
    max_rewrites: int = 1,
):
    def retrieve_node(s: State) -> State:
        return {"docs": retrieve(s.get("query") or s["question"])}

    def grade_node(s: State) -> State:
        return {"relevant": [d for d in s["docs"] if is_relevant(s["question"], d)]}

    def rewrite_node(s: State) -> State:
        return {"query": rewrite(s["question"]), "rewrites": s.get("rewrites", 0) + 1}

    def generate_node(s: State) -> State:
        return {"answer": generate(s["question"], s["relevant"])}

    def abstain_node(s: State) -> State:
        return {"answer": NOT_FOUND}

    def decide(s: State) -> str:
        if s["relevant"]:
            return "generate"
        return "rewrite" if s.get("rewrites", 0) < max_rewrites else "abstain"

    g = StateGraph(State)
    for name, fn in [
        ("retrieve", retrieve_node),
        ("grade", grade_node),
        ("rewrite", rewrite_node),
        ("generate", generate_node),
        ("abstain", abstain_node),
    ]:
        g.add_node(name, fn)
    g.add_edge(START, "retrieve")
    g.add_edge("retrieve", "grade")
    g.add_conditional_edges("grade", decide, {"generate": "generate", "rewrite": "rewrite", "abstain": "abstain"})
    g.add_edge("rewrite", "retrieve")
    g.add_edge("generate", END)
    g.add_edge("abstain", END)
    return g.compile()
