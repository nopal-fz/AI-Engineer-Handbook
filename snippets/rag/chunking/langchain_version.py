"""Chunking dengan text splitter LangChain."""

import re

from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter


def recursive_split(text: str, size: int, overlap: int = 0) -> list[str]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=size,  # dalam karakter, karena length_function bawaannya len
        chunk_overlap=overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    return splitter.split_text(text)


def split_by_section(text: str, size: int) -> list[Document]:
    # Ubah "D. Beban dan Masa Studi" jadi judul Markdown, lalu pecah per judul.
    markdown = re.sub(r"^([A-Z]\. .+)$", r"## \1", text, flags=re.M)
    sections = MarkdownHeaderTextSplitter(headers_to_split_on=[("##", "section")]).split_text(markdown)
    # Bagian yang masih terlalu panjang dipecah lagi; metadata "section" ikut ke setiap potongan.
    return RecursiveCharacterTextSplitter(chunk_size=size, chunk_overlap=0).split_documents(sections)
