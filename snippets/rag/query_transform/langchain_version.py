"""Query transformation di LangChain: chain untuk rewrite dan MultiQueryRetriever."""

from langchain_classic.retrievers import MultiQueryRetriever
from langchain_core.language_models import BaseLanguageModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_core.retrievers import BaseRetriever
from langchain_core.runnables import Runnable

REWRITE = PromptTemplate.from_template(
    "Tulis ulang pertanyaan mahasiswa berikut jadi pertanyaan formal yang lengkap dan jelas, "
    "dengan istilah yang mungkin dipakai di dokumen pedoman akademik. Jawab dengan pertanyaannya saja.\n\n{question}"
)
MULTI = PromptTemplate.from_template(
    "Tulis 3 versi lain dari pertanyaan berikut dengan sudut pandang berbeda, satu per baris, tanpa nomor.\n\n{question}"
)


def rewrite_then_retrieve(retriever: BaseRetriever, llm: BaseLanguageModel) -> Runnable:
    return REWRITE | llm | StrOutputParser() | retriever


def multi_query(retriever: BaseRetriever, llm: BaseLanguageModel) -> MultiQueryRetriever:
    # Hasil semua variasi digabung (union, tanpa duplikat). include_original ikut mencari pertanyaan aslinya.
    return MultiQueryRetriever.from_llm(retriever=retriever, llm=llm, prompt=MULTI, include_original=True)
