"""Generation dengan sitasi di LlamaIndex: CitationQueryEngine memberi nomor sumber ke setiap potongan konteks."""

from llama_index.core import VectorStoreIndex
from llama_index.core.query_engine import CitationQueryEngine


def build_engine(index: VectorStoreIndex, llm, k: int = 3) -> CitationQueryEngine:
    # Chunk dipotong lagi jadi potongan kecil berlabel "Source 1:", "Source 2:", dan LLM diminta menyitasinya.
    return CitationQueryEngine.from_args(index, llm=llm, similarity_top_k=k, citation_chunk_size=512)
