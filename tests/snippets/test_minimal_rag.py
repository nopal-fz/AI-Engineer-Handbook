"""Runs the three Bab 0 snippets offline with a bag-of-words embedder and a fake LLM."""

import re

import numpy as np
from langchain_core.embeddings import Embeddings
from langchain_core.runnables import RunnableLambda
from llama_index.core.base.embeddings.base import BaseEmbedding
from llama_index.core.llms import MockLLM

from snippets.rag.minimal import langchain_version, llamaindex_version, plain

CHUNKS = [
    "Masa studi jenjang S-1 di UNESA maksimal 14 semester.",
    "Semester Gasal dimulai 1 Agustus dan berakhir 31 Januari.",
    "Lama cuti akademik paling banyak 2 semester.",
]
QUESTION = "Berapa masa studi maksimal jenjang S-1?"
VOCAB = sorted({w for c in CHUNKS + [QUESTION] for w in re.findall(r"\w+", c.lower())})


def bow(text: str) -> list[float]:
    words = re.findall(r"\w+", text.lower())
    return [float(words.count(v)) + 1e-3 for v in VOCAB]


class BowEmbeddings(Embeddings):
    def embed_documents(self, texts):
        return [bow(t) for t in texts]

    def embed_query(self, text):
        return bow(text)


class BowEmbedding(BaseEmbedding):
    def _get_query_embedding(self, query):
        return bow(query)

    def _get_text_embedding(self, text):
        return bow(text)

    async def _aget_query_embedding(self, query):
        return bow(query)


def test_plain_retrieves_the_right_chunk_and_builds_the_prompt():
    embed = lambda texts: np.array([bow(t) for t in texts])
    index = plain.build_index(CHUNKS, embed)
    assert plain.retrieve(QUESTION, CHUNKS, index, embed, k=1) == [CHUNKS[0]]

    seen = {}
    out = plain.answer(QUESTION, CHUNKS, index, embed, llm=lambda p: seen.setdefault("prompt", p) and "14 semester")
    assert out == "14 semester"
    assert CHUNKS[0] in seen["prompt"] and QUESTION in seen["prompt"]


def test_langchain_chain_passes_retrieved_context_to_the_llm():
    seen = {}

    def fake_llm(prompt_value):
        seen["prompt"] = prompt_value.to_string()
        return "14 semester"

    chain = langchain_version.build_chain(CHUNKS, BowEmbeddings(), RunnableLambda(fake_llm), k=1)
    assert chain.invoke(QUESTION) == "14 semester"
    assert CHUNKS[0] in seen["prompt"] and QUESTION in seen["prompt"]


def test_llamaindex_engine_retrieves_the_right_chunk():
    engine = llamaindex_version.build_engine(CHUNKS, BowEmbedding(), MockLLM(), k=1)
    response = engine.query(QUESTION)
    assert [n.node.get_content() for n in response.source_nodes] == [CHUNKS[0]]
    # MockLLM echoes the prompt, so the answer text shows what the model was given.
    assert CHUNKS[0] in str(response)
