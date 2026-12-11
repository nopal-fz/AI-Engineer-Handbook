"""RAG minimal sebagai graf LangGraph: dua node, retrieve lalu generate, dengan state eksplisit."""

from collections.abc import Callable
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict, total=False):
    question: str
    docs: list[str]
    answer: str


def build_graph(retrieve: Callable[[str], list[str]], llm: Callable[[str], str]):
    def retrieve_node(s: State) -> State:
        return {"docs": retrieve(s["question"])}

    def generate_node(s: State) -> State:
        context = "\n\n".join(s["docs"])
        return {"answer": llm(f"Jawab hanya dari konteks.\n\nKonteks:\n{context}\n\nPertanyaan: {s['question']}")}

    g = StateGraph(State)
    g.add_node("retrieve", retrieve_node)
    g.add_node("generate", generate_node)
    g.add_edge(START, "retrieve")
    g.add_edge("retrieve", "generate")
    g.add_edge("generate", END)
    return g.compile()
