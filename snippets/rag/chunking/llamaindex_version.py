"""Chunking dengan node parser LlamaIndex."""

from llama_index.core import Document
from llama_index.core.node_parser import SentenceSplitter


def sentence_split(text: str, size_tokens: int, overlap_tokens: int = 0) -> list[str]:
    # chunk_size di sini dalam token, bukan karakter.
    parser = SentenceSplitter(chunk_size=size_tokens, chunk_overlap=overlap_tokens)
    nodes = parser.get_nodes_from_documents([Document(text=text)])
    return [n.get_content() for n in nodes]
