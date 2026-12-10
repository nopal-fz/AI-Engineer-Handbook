"""Baca PDF dengan loader LangChain. Setiap halaman jadi satu Document dengan metadata."""

from langchain_community.document_loaders import PyMuPDFLoader
from langchain_core.documents import Document


def load_pages(path: str) -> list[Document]:
    docs = PyMuPDFLoader(path).load()
    # metadata["page"] dimulai dari 0; simpan juga nomor yang biasa dibaca orang.
    for d in docs:
        d.metadata["page_number"] = d.metadata["page"] + 1
    return docs


if __name__ == "__main__":
    docs = load_pages("data/pedoman-akademik-unesa-2024.pdf")
    print(len(docs), docs[4].metadata["page_number"], docs[4].page_content[:200])
