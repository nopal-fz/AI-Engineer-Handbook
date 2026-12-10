"""Post-retrieval di LangChain: cross-encoder reranker lewat ContextualCompressionRetriever, dan LongContextReorder."""

from langchain_classic.retrievers import ContextualCompressionRetriever
from langchain_classic.retrievers.document_compressors import CrossEncoderReranker
from langchain_community.cross_encoders import HuggingFaceCrossEncoder
from langchain_community.document_transformers import LongContextReorder
from langchain_core.cross_encoders import BaseCrossEncoder
from langchain_core.retrievers import BaseRetriever


def load_cross_encoder(name: str = "BAAI/bge-reranker-base") -> BaseCrossEncoder:
    return HuggingFaceCrossEncoder(model_name=name)


def with_reranker(base: BaseRetriever, cross_encoder: BaseCrossEncoder, top_n: int = 3) -> ContextualCompressionRetriever:
    # base mengambil kandidat (misalnya 20), reranker menilai ulang dan menyisakan top_n.
    return ContextualCompressionRetriever(
        base_compressor=CrossEncoderReranker(model=cross_encoder, top_n=top_n), base_retriever=base
    )


def reorder(docs):
    return LongContextReorder().transform_documents(docs)
