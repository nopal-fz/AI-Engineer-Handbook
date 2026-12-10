"""Baca PDF dengan reader LlamaIndex. Setiap halaman jadi satu Document."""

from pathlib import Path

from llama_index.core import Document
from llama_index.readers.file import PyMuPDFReader


def load_pages(path: str) -> list[Document]:
    docs = PyMuPDFReader().load_data(file_path=Path(path))
    # source berisi nomor halaman mulai dari 1, sebagai string.
    for d in docs:
        d.metadata["page_number"] = int(d.metadata["source"])
    return docs


if __name__ == "__main__":
    docs = load_pages("data/pedoman-akademik-unesa-2024.pdf")
    print(len(docs), docs[4].metadata["page_number"], docs[4].text[:200])
