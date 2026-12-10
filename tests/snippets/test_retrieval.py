"""Chapter 5 snippets: BM25, hybrid and RRF on the handbook chunks."""

import numpy as np
from rank_bm25 import BM25Okapi

from snippets.rag.retrieval import langchain_version, llamaindex_version, plain
from tests.snippets.conftest import TEXTS, BowLC, BowLI, bow, section_of

QUESTION = "Berapa masa studi maksimal untuk mahasiswa S-1?"


def test_bm25_finds_the_masa_studi_section():
    bm25 = BM25Okapi([plain.tokenize(t) for t in TEXTS])
    top = plain.ranking(plain.bm25_scores(bm25, QUESTION))[0]
    assert section_of(TEXTS[top]) == "D. Beban dan Masa Studi"


def test_hybrid_alpha_extremes_reproduce_each_retriever():
    dense = np.array([0.9, 0.1, 0.5])
    sparse = np.array([1.0, 9.0, 2.0])
    assert plain.ranking(plain.hybrid(dense, sparse, 1.0)) == plain.ranking(dense)
    assert plain.ranking(plain.hybrid(dense, sparse, 0.0)) == plain.ranking(sparse)


def test_rrf_prefers_items_both_lists_rank_high():
    assert sorted(plain.rrf([[0, 1, 2], [1, 0, 2]])[:2]) == [0, 1]
    assert plain.rrf([[0, 1, 2, 3], [3, 1, 2, 0]])[0] == 1  # second in both lists beats first-and-last


def test_plain_dense_with_bow_vectors_runs_end_to_end():
    vecs = np.array([bow(t) for t in TEXTS])
    vecs /= np.linalg.norm(vecs, axis=1, keepdims=True)
    q = np.array(bow(QUESTION))
    q /= np.linalg.norm(q)
    assert len(plain.ranking(plain.dense_scores(q, vecs))) == len(TEXTS)


def test_langchain_ensemble_returns_the_masa_studi_section():
    docs = langchain_version.build(TEXTS, BowLC(), k=3).invoke(QUESTION)
    assert section_of(docs[0].page_content) == "D. Beban dan Masa Studi"


def test_llamaindex_fusion_returns_the_masa_studi_section():
    nodes = llamaindex_version.build(TEXTS, BowLI(), k=3).retrieve(QUESTION)
    assert section_of(nodes[0].node.get_content()) == "D. Beban dan Masa Studi"
