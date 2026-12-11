"""Chapter 12 snippets: the same tiny pipeline in LangGraph and Haystack."""

from haystack import component

from snippets.rag.frameworks import haystack_version, langgraph_version
from tests.snippets.conftest import TEXTS, section_of

QUESTION = "Berapa masa studi maksimal untuk mahasiswa S-1?"


def test_langgraph_minimal_graph_passes_docs_to_the_llm():
    seen = {}
    graph = langgraph_version.build_graph(lambda q: ["Masa studi S-1 maksimal 14 semester."], lambda p: seen.setdefault("p", p) and "14 semester")
    out = graph.invoke({"question": QUESTION})
    assert out["answer"] == "14 semester" and "maksimal 14 semester" in seen["p"]


@component
class EchoGenerator:
    """Stands in for a real generator; returns the prompt it was given."""

    @component.output_types(replies=list[str])
    def run(self, prompt: str):
        return {"replies": [prompt]}


def test_haystack_pipeline_retrieves_with_bm25_and_builds_the_prompt():
    p = haystack_version.build_pipeline(TEXTS, EchoGenerator(), k=1)
    prompt = haystack_version.ask(p, QUESTION)
    retrieved = prompt.split("Konteks:")[1].split("Pertanyaan:")[0].strip().lstrip("- ").strip()
    assert section_of(next(t for t in TEXTS if t.strip() == retrieved)) == "D. Beban dan Masa Studi"
