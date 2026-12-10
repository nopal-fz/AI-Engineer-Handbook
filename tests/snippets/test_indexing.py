"""Chapter 4 snippets: exact search agrees across NumPy, FAISS flat and Qdrant; HNSW trades a little recall for speed."""

import numpy as np
import pytest

from snippets.rag.indexing import faiss_version, numpy_flat, qdrant_version

rng = np.random.default_rng(0)
DIM = 32
VECTORS = rng.normal(size=(2000, DIM)).astype(np.float32)
VECTORS /= np.linalg.norm(VECTORS, axis=1, keepdims=True)
QUERIES = rng.normal(size=(50, DIM)).astype(np.float32)
QUERIES /= np.linalg.norm(QUERIES, axis=1, keepdims=True)
PAYLOADS = [{"id": i, "bab": "BAB I" if i % 2 else "BAB II"} for i in range(len(VECTORS))]


@pytest.fixture(scope="module")
def flat():
    index = numpy_flat.FlatIndex(DIM)
    index.add(VECTORS, PAYLOADS)
    return index


def test_faiss_flat_matches_numpy(flat):
    _, ids = faiss_version.search(faiss_version.build_flat(VECTORS), QUERIES, k=5)
    for q, row in zip(QUERIES, ids):
        assert [p["id"] for _, p in flat.search(q, 5)] == list(row)


def test_faiss_hnsw_recall_grows_with_ef_search():
    _, truth = faiss_version.search(faiss_version.build_flat(VECTORS), QUERIES, k=10)

    def recall(ef):
        _, ids = faiss_version.search(faiss_version.build_hnsw(VECTORS, ef_search=ef), QUERIES, k=10)
        return np.mean([len(set(a) & set(b)) / 10 for a, b in zip(ids, truth)])

    low, high = recall(10), recall(128)
    assert high >= low
    assert high > 0.95


def test_qdrant_matches_numpy_and_filters_by_payload(flat):
    client = qdrant_version.build(VECTORS, PAYLOADS)
    for q in QUERIES[:10]:
        assert [p.id for p in qdrant_version.search(client, q, 3)] == [p["id"] for _, p in flat.search(q, 3)]
        hits = qdrant_version.search(client, q, 3, bab="BAB II")
        assert all(h.payload["bab"] == "BAB II" for h in hits)
        assert [h.id for h in hits] == [p["id"] for _, p in flat.search(q, 3, where={"bab": "BAB II"})]
