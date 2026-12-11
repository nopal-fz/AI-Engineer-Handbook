"""RAG minimal dengan Haystack: komponen disambung jadi Pipeline secara eksplisit."""

from haystack import Document, Pipeline
from haystack.components.builders import PromptBuilder
from haystack.components.retrievers.in_memory import InMemoryBM25Retriever
from haystack.document_stores.in_memory import InMemoryDocumentStore

TEMPLATE = """Jawab hanya berdasarkan konteks. Jika jawabannya tidak ada, tulis "Tidak ditemukan".

Konteks:
{% for doc in documents %}
- {{ doc.content }}
{% endfor %}

Pertanyaan: {{ question }}
Jawaban:"""


def build_pipeline(chunks: list[str], generator, k: int = 2) -> Pipeline:
    store = InMemoryDocumentStore()
    store.write_documents([Document(content=c) for c in chunks])
    p = Pipeline()
    p.add_component("retriever", InMemoryBM25Retriever(document_store=store, top_k=k))
    p.add_component("prompt", PromptBuilder(template=TEMPLATE, required_variables=["question", "documents"]))
    p.add_component("llm", generator)  # mis. OpenAIGenerator, HuggingFaceLocalGenerator, atau komponen sendiri
    p.connect("retriever.documents", "prompt.documents")
    p.connect("prompt.prompt", "llm.prompt")
    return p


def ask(p: Pipeline, question: str) -> str:
    out = p.run({"retriever": {"query": question}, "prompt": {"question": question}})
    return out["llm"]["replies"][0]
