"""Hybrid retrieval di LlamaIndex: BM25 + vector index, digabung dengan QueryFusionRetriever."""

import re

from llama_index.core import VectorStoreIndex
from llama_index.core.base.embeddings.base import BaseEmbedding
from llama_index.core.llms import MockLLM
from llama_index.core.retrievers import QueryFusionRetriever
from llama_index.core.schema import TextNode
from llama_index.retrievers.bm25 import BM25Retriever


def build(chunks: list[str], embed_model: BaseEmbedding, k: int = 4) -> QueryFusionRetriever:
    nodes = [TextNode(text=c, id_=str(i)) for i, c in enumerate(chunks)]
    dense = VectorStoreIndex(nodes, embed_model=embed_model).as_retriever(similarity_top_k=k)
    # bm25s belum punya stopword bahasa Indonesia, jadi tokenizer sederhana dipasang sendiri.
    bm25 = BM25Retriever.from_defaults(
        nodes=nodes, similarity_top_k=k, tokenizer=lambda t: re.findall(r"\w\w+", t.lower()), skip_stemming=True
    )
    return QueryFusionRetriever(
        [dense, bm25],
        mode="reciprocal_rerank",  # RRF
        num_queries=1,  # 1 = tanpa membuat variasi query lewat LLM (itu Bab 6)
        similarity_top_k=k,
        llm=MockLLM(),  # tidak dipanggil saat num_queries=1
        use_async=False,
    )
