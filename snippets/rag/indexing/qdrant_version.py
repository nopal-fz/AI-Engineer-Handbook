"""Qdrant: vector database dengan payload dan filter. ":memory:" untuk mencoba tanpa server."""

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, FieldCondition, Filter, MatchValue, PointStruct, VectorParams


def build(vectors, payloads: list[dict], collection: str = "pedoman") -> QdrantClient:
    client = QdrantClient(":memory:")  # di production: QdrantClient(url="http://localhost:6333")
    client.create_collection(collection, vectors_config=VectorParams(size=len(vectors[0]), distance=Distance.COSINE))
    client.upsert(
        collection,
        points=[PointStruct(id=i, vector=list(map(float, v)), payload=p) for i, (v, p) in enumerate(zip(vectors, payloads))],
    )
    return client


def search(client: QdrantClient, query, k: int = 5, bab: str | None = None, collection: str = "pedoman"):
    flt = Filter(must=[FieldCondition(key="bab", match=MatchValue(value=bab))]) if bab else None
    return client.query_points(collection, query=list(map(float, query)), limit=k, query_filter=flt).points
