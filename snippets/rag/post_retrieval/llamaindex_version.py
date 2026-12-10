"""Post-retrieval di LlamaIndex: node postprocessor untuk rerank dan urutan konteks."""

from llama_index.core.postprocessor import LongContextReorder, SentenceTransformerRerank


def reranker(top_n: int = 3, model: str = "BAAI/bge-reranker-base") -> SentenceTransformerRerank:
    return SentenceTransformerRerank(model=model, top_n=top_n)


def reorder() -> LongContextReorder:
    return LongContextReorder()


# Pemakaian di query engine:
# index.as_query_engine(similarity_top_k=20, node_postprocessors=[reranker(3), reorder()])
