"""FAISS: index flat (exact) dan HNSW (approximate) untuk vektor yang sudah dinormalisasi."""

import faiss
import numpy as np


def build_flat(vectors: np.ndarray) -> faiss.Index:
    index = faiss.IndexFlatIP(vectors.shape[1])  # inner product = cosine untuk vektor ternormalisasi
    index.add(vectors.astype(np.float32))
    return index


def build_hnsw(vectors: np.ndarray, M: int = 16, ef_construction: int = 64, ef_search: int = 32) -> faiss.Index:
    index = faiss.IndexHNSWFlat(vectors.shape[1], M, faiss.METRIC_INNER_PRODUCT)
    index.hnsw.efConstruction = ef_construction  # lebar pencarian saat membangun graf
    index.hnsw.efSearch = ef_search  # lebar pencarian saat query; naikkan untuk recall lebih tinggi
    index.add(vectors.astype(np.float32))
    return index


def search(index: faiss.Index, queries: np.ndarray, k: int = 5) -> tuple[np.ndarray, np.ndarray]:
    scores, ids = index.search(queries.astype(np.float32), k)
    return scores, ids
