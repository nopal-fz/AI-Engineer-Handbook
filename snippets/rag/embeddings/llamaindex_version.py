"""Embedding dengan LlamaIndex: awalan e5 diatur lewat query_instruction dan text_instruction."""

from llama_index.embeddings.huggingface import HuggingFaceEmbedding

MODEL = "intfloat/multilingual-e5-small"


def load(name: str = MODEL) -> HuggingFaceEmbedding:
    return HuggingFaceEmbedding(
        model_name=name,
        query_instruction="query: ",
        text_instruction="passage: ",
        normalize=True,
    )


if __name__ == "__main__":
    emb = load()
    doc = emb.get_text_embedding("Masa studi S-1 maksimal 14 semester.")
    q = emb.get_query_embedding("Berapa lama maksimal kuliah S1?")
    print(len(q), sum(a * b for a, b in zip(q, doc)))
