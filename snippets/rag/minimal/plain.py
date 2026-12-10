"""RAG minimal tanpa framework: embed, cari, rakit prompt, panggil LLM."""

from collections.abc import Callable

import numpy as np

PROMPT = """Jawab hanya berdasarkan konteks. Jika jawabannya tidak ada di konteks, tulis "Tidak ditemukan".

Konteks:
{context}

Pertanyaan: {question}
Jawaban:"""


def build_index(chunks: list[str], embed: Callable[[list[str]], np.ndarray]) -> np.ndarray:
    """Embed semua chunk sekali di awal, lalu normalisasi supaya dot product = cosine."""
    vectors = np.asarray(embed(chunks), dtype=float)
    return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def retrieve(question: str, chunks: list[str], index: np.ndarray, embed, k: int = 2) -> list[str]:
    q = np.asarray(embed([question]), dtype=float)[0]
    q = q / np.linalg.norm(q)
    scores = index @ q
    top = np.argsort(-scores)[:k]
    return [chunks[i] for i in top]


def answer(question: str, chunks: list[str], index: np.ndarray, embed, llm: Callable[[str], str], k: int = 2) -> str:
    context = "\n\n".join(retrieve(question, chunks, index, embed, k))
    return llm(PROMPT.format(context=context, question=question))


if __name__ == "__main__":
    # pip install sentence-transformers groq ; export GROQ_API_KEY=...
    from groq import Groq
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer("intfloat/multilingual-e5-small")
    client = Groq()

    # Model e5 dilatih dengan awalan "query: " dan "passage: ".
    def embed_passages(texts):
        return model.encode([f"passage: {t}" for t in texts])

    def embed_query(texts):
        return model.encode([f"query: {t}" for t in texts])

    def llm(prompt: str) -> str:
        out = client.chat.completions.create(
            model="openai/gpt-oss-20b", messages=[{"role": "user", "content": prompt}]
        )
        return out.choices[0].message.content

    chunks = [
        "Masa studi jenjang S-1 di UNESA maksimal 14 semester.",
        "Semester Gasal dimulai 1 Agustus dan berakhir 31 Januari.",
        "Lama cuti akademik paling banyak 2 semester.",
    ]
    index = build_index(chunks, embed_passages)
    print(answer("Maksimal berapa semester kuliah S1?", chunks, index, embed_query, llm))
