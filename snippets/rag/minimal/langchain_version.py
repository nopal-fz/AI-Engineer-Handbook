"""RAG minimal dengan LangChain (LCEL)."""

from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable, RunnablePassthrough
from langchain_core.vectorstores import InMemoryVectorStore

PROMPT = ChatPromptTemplate.from_template(
    """Jawab hanya berdasarkan konteks. Jika jawabannya tidak ada di konteks, tulis "Tidak ditemukan".

Konteks:
{context}

Pertanyaan: {question}
Jawaban:"""
)


def format_docs(docs) -> str:
    return "\n\n".join(d.page_content for d in docs)


def build_chain(chunks: list[str], embeddings: Embeddings, llm: BaseChatModel | Runnable, k: int = 2) -> Runnable:
    store = InMemoryVectorStore.from_texts(chunks, embedding=embeddings)
    retriever = store.as_retriever(search_kwargs={"k": k})
    return (
        {"context": retriever | format_docs, "question": RunnablePassthrough()}
        | PROMPT
        | llm
        | StrOutputParser()
    )


if __name__ == "__main__":
    # pip install langchain-huggingface langchain-groq ; export GROQ_API_KEY=...
    from langchain_groq import ChatGroq
    from langchain_huggingface import HuggingFaceEmbeddings

    embeddings = HuggingFaceEmbeddings(model_name="intfloat/multilingual-e5-small")
    llm = ChatGroq(model="openai/gpt-oss-20b")
    chunks = [
        "Masa studi jenjang S-1 di UNESA maksimal 14 semester.",
        "Semester Gasal dimulai 1 Agustus dan berakhir 31 Januari.",
        "Lama cuti akademik paling banyak 2 semester.",
    ]
    chain = build_chain(chunks, embeddings, llm)
    print(chain.invoke("Maksimal berapa semester kuliah S1?"))
