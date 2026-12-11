"""Corrective RAG tanpa framework: nilai relevansi chunk, tulis ulang pertanyaan sekali, atau menolak."""

from collections.abc import Callable

NOT_FOUND = "Tidak ditemukan di pedoman."
GRADE = "Apakah potongan dokumen ini menjawab pertanyaan? Jawab ya atau tidak.\n\nPertanyaan: {q}\n\nDokumen: {doc}"
REWRITE = "Tulis ulang pertanyaan berikut jadi pertanyaan formal yang lebih mudah dicari di pedoman akademik.\n\n{q}"


def corrective_rag(
    question: str,
    retrieve: Callable[[str], list[str]],
    llm: Callable[[str], str],
    generate: Callable[[str, list[str]], str],
    max_rewrites: int = 1,
) -> dict:
    query, trace = question, []
    for attempt in range(max_rewrites + 1):
        docs = retrieve(query)
        relevant = [d for d in docs if llm(GRADE.format(q=question, doc=d)).strip().lower().startswith("ya")]
        trace.append({"query": query, "retrieved": len(docs), "relevant": len(relevant)})
        if relevant:
            return {"answer": generate(question, relevant), "trace": trace}
        if attempt < max_rewrites:
            query = llm(REWRITE.format(q=question)).strip()
    # Tidak ada bukti setelah semua percobaan: lebih baik menolak daripada mengarang.
    return {"answer": NOT_FOUND, "trace": trace}
