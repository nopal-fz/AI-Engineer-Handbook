"""Chapter 6 snippets with scripted fake LLMs."""

from langchain_core.language_models.fake import FakeListLLM
from langchain_core.vectorstores import InMemoryVectorStore
from llama_index.core import VectorStoreIndex
from llama_index.core.llms import MockLLM
from llama_index.core.schema import TextNode

from snippets.rag.query_transform import langchain_version, llamaindex_version, plain
from tests.snippets.conftest import TEXTS, BowLC, BowLI, section_of

CASUAL = "bisa ga cuti pas semester 1?"


def test_multi_query_fuses_the_original_and_its_variants():
    asked = []

    def search(q):
        asked.append(q)
        return [len(q) % 3, 9]

    out = plain.multi_query(CASUAL, lambda p: "versi satu\nversi dua\n- versi tiga", search, n=3)
    assert asked == [CASUAL, "versi satu", "versi dua", "versi tiga"]
    assert out[0] == 9  # found by every query, so RRF ranks it first


def test_hyde_searches_with_the_generated_passage():
    seen = {}
    plain.hyde(CASUAL, lambda p: "Cuti akademik tidak diberikan pada semester 1.", lambda t: seen.setdefault("t", t) and [0])
    assert seen["t"].startswith("Cuti akademik")


def test_rewrite_and_decompose_parse_llm_output():
    assert plain.rewrite(CASUAL, lambda p: "  Apakah boleh cuti di semester 1?\n") == "Apakah boleh cuti di semester 1?"
    assert plain.decompose("x", lambda p: "1) a\n\n- b") == ["1) a", "b"]


def test_langchain_rewrite_chain_retrieves_with_the_rewritten_question():
    retriever = InMemoryVectorStore.from_texts(TEXTS, BowLC()).as_retriever(search_kwargs={"k": 1})
    llm = FakeListLLM(responses=["Apakah cuti akademik boleh diajukan pada semester 1?"])
    docs = langchain_version.rewrite_then_retrieve(retriever, llm).invoke({"question": CASUAL})
    assert section_of(docs[0].page_content) == "H. Status Cuti Akademik"


def test_langchain_multi_query_runs_every_variant():
    retriever = InMemoryVectorStore.from_texts(TEXTS, BowLC()).as_retriever(search_kwargs={"k": 2})
    llm = FakeListLLM(responses=["syarat cuti akademik\nkapan boleh cuti\ncuti mahasiswa baru"])
    docs = langchain_version.multi_query(retriever, llm).invoke(CASUAL)
    assert any(section_of(d.page_content) == "H. Status Cuti Akademik" for d in docs)


def test_llamaindex_multi_query_and_hyde_run():
    nodes = [TextNode(text=t, id_=str(i)) for i, t in enumerate(TEXTS)]
    retriever = VectorStoreIndex(nodes, embed_model=BowLI()).as_retriever(similarity_top_k=2)
    out = llamaindex_version.multi_query(retriever, MockLLM(max_tokens=8), n=3, k=2).retrieve(CASUAL)
    assert 0 < len(out) <= 2
    bundle = llamaindex_version.hyde_transform(MockLLM(max_tokens=8)).run(CASUAL)
    assert CASUAL in bundle.custom_embedding_strs and len(bundle.custom_embedding_strs) == 2
