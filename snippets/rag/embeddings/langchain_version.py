"""Embedding dengan LangChain: awalan e5 diatur lewat encode_kwargs dan query_encode_kwargs."""

from langchain_huggingface import HuggingFaceEmbeddings

MODEL = "intfloat/multilingual-e5-small"


def load(name: str = MODEL) -> HuggingFaceEmbeddings:
    return HuggingFaceEmbeddings(
        model_name=name,
        encode_kwargs={"prompt": "passage: ", "normalize_embeddings": True},  # embed_documents
        query_encode_kwargs={"prompt": "query: ", "normalize_embeddings": True},  # embed_query
    )


if __name__ == "__main__":
    emb = load()
    docs = emb.embed_documents(["Masa studi S-1 maksimal 14 semester."])
    q = emb.embed_query("Berapa lama maksimal kuliah S1?")
    print(len(q), sum(a * b for a, b in zip(q, docs[0])))
