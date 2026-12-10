"""Query transformation di LlamaIndex: HyDE dan QueryFusionRetriever yang membuat variasi query."""

from llama_index.core.base.base_retriever import BaseRetriever
from llama_index.core.indices.query.query_transform import HyDEQueryTransform
from llama_index.core.llms import LLM
from llama_index.core.retrievers import QueryFusionRetriever

MULTI = (
    "Tulis {num_queries} versi lain dari pertanyaan berikut dengan sudut pandang berbeda, "
    "satu per baris, tanpa nomor.\n\n{query}"
)


def hyde_transform(llm: LLM) -> HyDEQueryTransform:
    # Embedding dihitung dari pertanyaan asli + jawaban karangan LLM (include_original=True).
    return HyDEQueryTransform(llm=llm, include_original=True)


def multi_query(retriever: BaseRetriever, llm: LLM, n: int = 4, k: int = 4) -> QueryFusionRetriever:
    return QueryFusionRetriever(
        [retriever],
        llm=llm,
        query_gen_prompt=MULTI,
        num_queries=n,  # termasuk pertanyaan asli
        mode="reciprocal_rerank",
        similarity_top_k=k,
        use_async=False,
    )
