"""Chapter 7 snippets. The reranker models run in the model CI job; the rest runs offline."""

import os

import numpy as np
import pytest
from langchain_core.cross_encoders import BaseCrossEncoder
from langchain_core.documents import Document
from langchain_core.vectorstores import InMemoryVectorStore

from snippets.rag.post_retrieval import langchain_version, plain
from tests.snippets.conftest import TEXTS, BowLC, section_of

QUESTION = "Berapa masa studi maksimal untuk mahasiswa S-1?"


def keyword_score(pairs):
    return [float(sum(w in c.lower() for w in ("masa studi", "s-1", "maksimal"))) for _, c in pairs]


def test_rerank_reorders_candidates_by_cross_encoder_score():
    candidates = list(range(len(TEXTS)))
    top = plain.rerank(QUESTION, TEXTS, candidates, keyword_score, top_n=1)
    assert section_of(TEXTS[top[0]]) == "D. Beban dan Masa Studi"


def test_mmr_lambda_one_is_relevance_and_lower_lambda_skips_duplicates():
    q = np.array([1.0, 0.0])
    v = np.array([[1, 0.01], [1, 0.02], [0.7, 0.7]], dtype=float)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    assert plain.mmr(q, v, 2, lam=1.0) == [0, 1]
    assert plain.mmr(q, v, 2, lam=0.3) == [0, 2]


def test_ends_first_puts_the_best_chunks_at_both_ends():
    assert plain.ends_first(["1", "2", "3", "4", "5"]) == ["1", "3", "5", "4", "2"]


class KeywordCrossEncoder(BaseCrossEncoder):
    def score(self, text_pairs):
        return keyword_score(text_pairs)


def test_langchain_compression_retriever_keeps_top_n_after_rerank():
    base = InMemoryVectorStore.from_texts(TEXTS, BowLC()).as_retriever(search_kwargs={"k": 10})
    docs = langchain_version.with_reranker(base, KeywordCrossEncoder(), top_n=2).invoke(QUESTION)
    assert len(docs) == 2
    assert section_of(docs[0].page_content) == "D. Beban dan Masa Studi"


def test_langchain_long_context_reorder_keeps_all_documents():
    docs = [Document(page_content=str(i)) for i in range(5)]
    assert sorted(d.page_content for d in langchain_version.reorder(docs)) == [str(i) for i in range(5)]


def _model_or_skip():
    try:
        from snippets.rag.post_retrieval import llamaindex_version

        return llamaindex_version, langchain_version.load_cross_encoder()
    except Exception as exc:
        if os.environ.get("REQUIRE_MODEL") == "1":
            raise
        pytest.skip(f"reranker model unavailable: {exc}")


def test_real_rerankers_agree_with_each_other_and_with_the_precomputed_scores():
    li, ce = _model_or_skip()
    import json

    from tests.snippets.conftest import ROOT

    question = "Berapa masa studi maksimal untuk mahasiswa S-1 di Unesa?"  # golden set a08
    stored = json.loads((ROOT / "public" / "data" / "rerank.json").read_text(encoding="utf-8"))["scores"]["a08"]
    from llama_index.core import QueryBundle
    from llama_index.core.schema import NodeWithScore, TextNode

    nodes = [NodeWithScore(node=TextNode(text=t), score=0.0) for t in TEXTS]
    li_top = li.reranker(top_n=1).postprocess_nodes(nodes, QueryBundle(question))[0].node.get_content()
    lc_top = TEXTS[int(np.argmax(ce.score([(question, t) for t in TEXTS])))]
    assert li_top == lc_top == TEXTS[int(np.argmax(stored))]
    assert section_of(li_top) == "D. Beban dan Masa Studi"
