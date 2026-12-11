"""Chapter 9 snippets: the corrective loop takes the right path in each case, plainly and as a LangGraph graph."""

import pytest

from snippets.rag.rag_types import langgraph_version, plain

DOC_OK = "Cuti akademik tidak dapat diajukan pada semester 1."
DOC_OFF = "Wisuda dilaksanakan setelah yudisium."


def make(first: list[str], after_rewrite: list[str]):
    calls = []

    def retrieve(q):
        calls.append(q)
        return first if len(calls) == 1 else after_rewrite

    return retrieve, calls


relevant = lambda q, d: "cuti" in d.lower()
generate = lambda q, docs: f"Jawaban dari {len(docs)} dokumen"


@pytest.mark.parametrize(
    "first, after, answer, n_retrievals",
    [
        ([DOC_OK, DOC_OFF], [], "Jawaban dari 1 dokumen", 1),  # relevant at once
        ([DOC_OFF], [DOC_OK], "Jawaban dari 1 dokumen", 2),  # relevant after one rewrite
        ([DOC_OFF], [DOC_OFF], "Tidak ditemukan di pedoman.", 2),  # nothing relevant: abstain
    ],
)
def test_plain_and_langgraph_take_the_same_path(first, after, answer, n_retrievals):
    retrieve, calls = make(first, after)
    llm = lambda p: ("ya" if "cuti akademik" in p.lower() and "Dokumen:" in p else "tidak") if "Dokumen:" in p else "pertanyaan formal"
    out = plain.corrective_rag("bisa cuti semester 1?", retrieve, llm, generate)
    assert out["answer"] == answer and len(calls) == n_retrievals

    retrieve, calls = make(first, after)
    graph = langgraph_version.build_graph(retrieve, relevant, lambda q: "pertanyaan formal", generate)
    state = graph.invoke({"question": "bisa cuti semester 1?"})
    assert state["answer"] == answer and len(calls) == n_retrievals
    if n_retrievals == 2:
        assert calls[1] == "pertanyaan formal"
