"""Shared offline fixtures: a bag-of-words embedder for LangChain and LlamaIndex, and the handbook chunks."""

import json
import os
import re
from pathlib import Path

import pytest
from langchain_core.embeddings import Embeddings
from llama_index.core.base.embeddings.base import BaseEmbedding

os.environ.setdefault("HAYSTACK_TELEMETRY_ENABLED", "False")  # no network calls from tests

ROOT = Path(__file__).resolve().parents[2]
CHUNKS = [json.loads(l) for l in (ROOT / "data" / "chunks.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
TEXTS = [c["text"] for c in CHUNKS]
VOCAB = sorted({w for t in TEXTS for w in re.findall(r"\w\w+", t.lower())})
INDEX = {w: i for i, w in enumerate(VOCAB)}


def bow(text: str) -> list[float]:
    v = [0.0] * len(VOCAB)
    for w in re.findall(r"\w\w+", text.lower()):
        if w in INDEX:
            v[INDEX[w]] += 1.0
    v[0] += 1e-6  # never an all-zero vector
    return v


class BowLC(Embeddings):
    def embed_documents(self, texts):
        return [bow(t) for t in texts]

    def embed_query(self, text):
        return bow(text)


class BowLI(BaseEmbedding):
    def _get_query_embedding(self, query):
        return bow(query)

    def _get_text_embedding(self, text):
        return bow(text)

    async def _aget_query_embedding(self, query):
        return bow(query)


def section_of(text: str) -> str:
    return next(c["section"] for c in CHUNKS if c["text"] == text)


@pytest.fixture
def chunks():
    return CHUNKS
