"""Chapter 8 snippets: prompt, citation checks, structured output, citation engine."""

import json

from langchain_core.language_models.fake import FakeListLLM
from llama_index.core import VectorStoreIndex
from llama_index.core.llms import MockLLM
from llama_index.core.schema import TextNode

from snippets.rag.generation import langchain_version, llamaindex_version, plain
from tests.snippets.conftest import TEXTS, BowLI

CHUNKS = [
    {"section": "D. Beban dan Masa Studi", "page": 5, "text": "Masa studi S-1 di UNESA maksimal 14 semester."},
    {"section": "H. Status Cuti Akademik", "page": 6, "text": "Cuti akademik paling banyak 2 semester."},
]


def test_prompt_numbers_chunks_and_allows_abstaining():
    p = plain.build_prompt("Berapa masa studi S-1?", CHUNKS)
    assert "[1] (D. Beban dan Masa Studi, hlm. 5)" in p and "[2] (H. Status Cuti Akademik, hlm. 6)" in p
    assert plain.NOT_FOUND in p


def test_check_finds_citations_invalid_numbers_and_abstentions():
    ok = plain.answer("q", CHUNKS, lambda p: "Maksimal 14 semester [1].")
    assert ok["cited"] == [1] and not ok["invalid_citations"] and not ok["abstained"]
    bad = plain.check("Maksimal 14 semester [3].", 2)
    assert bad["invalid_citations"] == [3]
    assert plain.check("Tidak ditemukan di pedoman.", 2)["abstained"]


def test_langchain_structured_output_parses_json():
    llm = FakeListLLM(responses=[json.dumps({"found": True, "answer": "14 semester", "sources": [1]})])
    out = langchain_version.build_chain(llm).invoke({"context": plain.format_context(CHUNKS), "question": "Masa studi S-1?"})
    assert out.found and out.sources == [1] and out.answer == "14 semester"


def test_llamaindex_citation_engine_labels_sources():
    index = VectorStoreIndex([TextNode(text=t) for t in TEXTS], embed_model=BowLI())
    response = llamaindex_version.build_engine(index, MockLLM(max_tokens=16), k=2).query("Berapa masa studi maksimal S-1?")
    assert response.source_nodes
    assert response.source_nodes[0].node.get_content().startswith("Source 1:")
