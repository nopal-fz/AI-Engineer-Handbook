"""Hybrid retrieval di LangChain: BM25 + vector store, digabung dengan EnsembleRetriever (RRF berbobot)."""

import re

from langchain_classic.retrievers import EnsembleRetriever
from langchain_community.retrievers import BM25Retriever
from langchain_core.embeddings import Embeddings
from langchain_core.vectorstores import InMemoryVectorStore


def tokenize(text: str) -> list[str]:
    return re.findall(r"\w\w+", text.lower())


def build(chunks: list[str], embeddings: Embeddings, k: int = 4, weights=(0.5, 0.5)) -> EnsembleRetriever:
    bm25 = BM25Retriever.from_texts(chunks, preprocess_func=tokenize, k=k)
    dense = InMemoryVectorStore.from_texts(chunks, embedding=embeddings).as_retriever(search_kwargs={"k": k})
    # EnsembleRetriever memakai weighted reciprocal rank fusion dengan konstanta c=60.
    return EnsembleRetriever(retrievers=[bm25, dense], weights=list(weights))
