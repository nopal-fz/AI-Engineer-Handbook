"""Chapter 3 snippets with the real e5 model.

The model is downloaded from Hugging Face, so these tests skip when it is unavailable,
unless REQUIRE_MODEL=1 (set in CI), in which case a missing model is a failure.
"""

import json
import os
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
REQUIRE = os.environ.get("REQUIRE_MODEL") == "1"


def _import_or_skip():
    try:
        from snippets.rag.embeddings import langchain_version, llamaindex_version, plain

        model = plain.load()
    except Exception as exc:  # missing package or no network
        if REQUIRE:
            raise
        pytest.skip(f"e5 model unavailable: {exc}")
    return plain, langchain_version, llamaindex_version, model


@pytest.fixture(scope="module")
def mods():
    return _import_or_skip()


@pytest.fixture(scope="module")
def chunks():
    rows = [json.loads(l) for l in (ROOT / "data" / "chunks.jsonl").read_text(encoding="utf-8").splitlines()]
    return rows


def test_vectors_are_384_dim_and_normalised(mods):
    plain, *_, model = mods
    v = plain.embed_query(model, "Berapa masa studi maksimal S-1?")
    assert v.shape == (384,)
    assert np.isclose(np.linalg.norm(v), 1, atol=1e-4)


def test_three_versions_give_the_same_vectors(mods):
    plain, lc, li, model = mods
    text, question = "Masa studi S-1 di UNESA maksimal 14 semester.", "Berapa masa studi maksimal S-1?"
    base_doc = plain.embed_passages(model, [text])[0]
    base_q = plain.embed_query(model, question)
    lc_emb, li_emb = lc.load(), li.load()
    assert np.allclose(lc_emb.embed_documents([text])[0], base_doc, atol=1e-4)
    assert np.allclose(lc_emb.embed_query(question), base_q, atol=1e-4)
    assert np.allclose(li_emb.get_text_embedding(text), base_doc, atol=1e-4)
    assert np.allclose(li_emb.get_query_embedding(question), base_q, atol=1e-4)


def test_ranks_the_masa_studi_section_first(mods, chunks):
    plain, *_, model = mods
    vecs = plain.embed_passages(model, [c["text"] for c in chunks])
    top = plain.rank(plain.embed_query(model, "Berapa masa studi maksimal untuk mahasiswa S-1 di Unesa?"), vecs, k=1)
    assert chunks[top[0][0]]["section"] == "D. Beban dan Masa Studi"


def test_precomputed_vectors_match_the_snippet(mods, chunks):
    plain, *_, model = mods
    data = json.loads((ROOT / "public" / "data" / "embeddings.json").read_text(encoding="utf-8"))
    fresh = plain.embed_passages(model, [chunks[5]["text"]])[0]
    assert np.allclose(fresh, data["chunks"][5]["vec"], atol=2e-3)  # stored rounded to 3 decimals
