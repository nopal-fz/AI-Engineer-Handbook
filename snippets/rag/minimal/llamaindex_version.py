"""RAG minimal dengan LlamaIndex."""

from llama_index.core import PromptTemplate, VectorStoreIndex
from llama_index.core.base.embeddings.base import BaseEmbedding
from llama_index.core.llms import LLM
from llama_index.core.query_engine import BaseQueryEngine
from llama_index.core.schema import TextNode

PROMPT = PromptTemplate(
    """Jawab hanya berdasarkan konteks. Jika jawabannya tidak ada di konteks, tulis "Tidak ditemukan".

Konteks:
{context_str}

Pertanyaan: {query_str}
Jawaban:"""
)


def build_engine(chunks: list[str], embed_model: BaseEmbedding, llm: LLM, k: int = 2) -> BaseQueryEngine:
    # TextNode dipakai langsung supaya LlamaIndex tidak memotong ulang chunk kita.
    nodes = [TextNode(text=c) for c in chunks]
    index = VectorStoreIndex(nodes, embed_model=embed_model)
    return index.as_query_engine(llm=llm, similarity_top_k=k, text_qa_template=PROMPT)


if __name__ == "__main__":
    # pip install llama-index-embeddings-huggingface llama-index-llms-groq ; export GROQ_API_KEY=...
    from llama_index.embeddings.huggingface import HuggingFaceEmbedding
    from llama_index.llms.groq import Groq

    embed_model = HuggingFaceEmbedding(model_name="intfloat/multilingual-e5-small")
    llm = Groq(model="openai/gpt-oss-20b")
    chunks = [
        "Masa studi jenjang S-1 di UNESA maksimal 14 semester.",
        "Semester Gasal dimulai 1 Agustus dan berakhir 31 Januari.",
        "Lama cuti akademik paling banyak 2 semester.",
    ]
    engine = build_engine(chunks, embed_model, llm)
    print(engine.query("Maksimal berapa semester kuliah S1?"))
