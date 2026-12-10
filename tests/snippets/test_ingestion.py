"""Chapter 1 snippets: the three loaders read the real handbook PDF the same way, and cleaning fixes it."""

from pathlib import Path

import pytest

from snippets.rag.ingestion import langchain_version, llamaindex_version, plain

PDF = str(Path(__file__).resolve().parents[2] / "data" / "pedoman-akademik-unesa-2024.pdf")


@pytest.fixture(scope="module")
def pages():
    return plain.load_pages(PDF)


def test_all_loaders_return_one_item_per_page_with_numbers_from_one(pages):
    lc = langchain_version.load_pages(PDF)
    li = llamaindex_version.load_pages(PDF)
    assert len(pages) == len(lc) == len(li) == 26
    assert [p["page"] for p in pages] == [d.metadata["page_number"] for d in lc] == [d.metadata["page_number"] for d in li]


def test_loaders_extract_the_same_text(pages):
    lc = langchain_version.load_pages(PDF)
    li = llamaindex_version.load_pages(PDF)
    assert pages[4]["text"].strip() == lc[4].page_content.strip()
    assert pages[4]["text"] == li[4].text


def test_raw_text_has_the_problems_cleaning_fixes(pages):
    raw = pages[4]["text"]
    lines = [l.strip() for l in raw.splitlines()]
    assert "4" in lines  # printed page number, while this is PDF page 5
    assert "D." in lines  # heading marker split from its title
    assert "masa studi di UNESA maksimal 14 semester" not in raw  # sentence split by a line wrap


def test_clean_restores_headings_and_sentences(pages):
    text = plain.clean(pages[4]["text"])
    lines = text.splitlines()
    assert "D. Beban dan Masa Studi" in lines
    assert "masa studi di UNESA maksimal 14 semester" in text
    assert not any(l.isdigit() for l in lines)
