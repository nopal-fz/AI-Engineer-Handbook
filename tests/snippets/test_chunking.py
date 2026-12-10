"""Chapter 2 snippets on the same handbook text the playground uses."""

import json
import re
from pathlib import Path

import pytest

from snippets.rag.chunking import langchain_version, llamaindex_version, plain

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = json.loads(re.search(r"SAMPLE_TEXT = (\".*?\");\n", (ROOT / "lib" / "sample-text.ts").read_text(encoding="utf-8")).group(1))
HEADINGS = [l for l in SAMPLE.splitlines() if re.match(r"^[A-Z]\. ", l)]


@pytest.mark.parametrize("size", [200, 500, 1000])
def test_plain_recursive_respects_size_and_keeps_all_text(size):
    chunks = plain.recursive_split(SAMPLE, size)
    assert all(len(c) <= size for c in chunks)
    assert "".join(chunks) == SAMPLE


def test_plain_overlap_repeats_text():
    chunks = plain.recursive_split(SAMPLE, 500, overlap=50)
    assert all(len(c) <= 500 for c in chunks)
    assert sum(map(len, chunks)) > len(SAMPLE)


def test_plain_sections_never_mix_headings():
    chunks = plain.split_by_section(SAMPLE, 800)
    assert {c["heading"] for c in chunks} == set(HEADINGS)
    for c in chunks:
        assert sum(1 for l in c["text"].splitlines() if l in HEADINGS) <= 1


def test_langchain_recursive_respects_size():
    chunks = langchain_version.recursive_split(SAMPLE, 500, 50)
    assert all(len(c) <= 500 for c in chunks)
    assert "maksimal 14 semester" in "".join(chunks)


def test_langchain_section_split_labels_every_chunk_with_one_section():
    docs = langchain_version.split_by_section(SAMPLE, 800)
    assert {d.metadata["section"] for d in docs} == set(HEADINGS)
    assert all(len(d.page_content) <= 800 for d in docs)


def test_plain_recursive_alone_merges_short_sections():
    # Without section awareness, short neighbouring sections end up in one chunk (F, G and H at size 1800).
    chunks = plain.recursive_split(SAMPLE, 1800)
    assert any(sum(1 for l in c.splitlines() if l in HEADINGS) > 1 for c in chunks)


def test_llamaindex_sentence_split_returns_text_from_the_source():
    chunks = llamaindex_version.sentence_split(SAMPLE, 128, 16)
    assert len(chunks) > 3
    assert all(c.split()[0] in SAMPLE for c in chunks)
