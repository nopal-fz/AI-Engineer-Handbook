"""Memori di LangGraph: checkpointer menyimpan state per thread_id, jadi percakapan bisa dilanjutkan."""

from typing import Annotated, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages


class State(TypedDict):
    messages: Annotated[list, add_messages]  # pesan baru ditambahkan, bukan menimpa


def build(respond):
    """respond(messages) -> pesan balasan. Di production, ganti InMemorySaver dengan checkpointer database."""
    g = StateGraph(State)
    g.add_node("chat", lambda s: {"messages": [respond(s["messages"])]})
    g.add_edge(START, "chat")
    g.add_edge("chat", END)
    return g.compile(checkpointer=InMemorySaver())


def say(app, thread_id: str, text: str) -> str:
    out = app.invoke({"messages": [("user", text)]}, config={"configurable": {"thread_id": thread_id}})
    return out["messages"][-1].content
