"""Chapter 10 snippets: metrics on the real golden set with BM25, the judge parsers, and the CI gate."""

import json

from rank_bm25 import BM25Okapi

from snippets.rag.evaluation import ci_gate, llm_judge, metrics
from snippets.rag.retrieval.plain import tokenize
from tests.snippets.conftest import CHUNKS, ROOT

GOLDEN = [json.loads(l) for l in (ROOT / "data" / "golden_set.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
KEYS = [f"{c['bab']} | {c['section']}" if c["section"] else c["bab"] or "Kata pengantar" for c in CHUNKS]


def test_metric_functions():
    ranked = ["x", "a", "y", "b"]
    assert metrics.hit_at_k(ranked, {"a"}, 1) == 0 and metrics.hit_at_k(ranked, {"a"}, 2) == 1
    assert metrics.reciprocal_rank(ranked, {"a", "b"}) == 0.5
    assert 0 < metrics.ndcg_at_k(ranked, {"a", "b"}, 4) < 1
    assert metrics.ndcg_at_k(["a", "b"], {"a", "b"}, 2) == 1


def test_bm25_on_the_golden_set_and_the_gate():
    bm25 = BM25Okapi([tokenize(c["text"]) for c in CHUNKS])

    def retrieve(q):
        scores = bm25.get_scores(tokenize(q))
        return [KEYS[i] for i in sorted(range(len(KEYS)), key=lambda i: -scores[i])]

    m = metrics.evaluate_retrieval(GOLDEN, retrieve)
    assert m["n"] == 58
    assert m["hit@3"] >= m["hit@1"] >= 0.8
    assert ci_gate.check_thresholds(m, {"hit@1": 0.8}) == []
    assert ci_gate.check_thresholds(m, {"hit@1": 0.999}) != []


def test_judges_parse_llm_output():
    fake = lambda p: 'Hasil: {"claims": [{"claim": "14 semester", "supported": true}, {"claim": "4 tahun", "supported": false}]}'
    assert llm_judge.faithfulness("...", "...", fake) == 0.5
    assert llm_judge.faithfulness("Tidak ditemukan.", "...", lambda p: '{"claims": []}') == 1.0
    assert llm_judge.correctness("q", "S.Kom.", "S.Kom.", lambda p: '{"score": 1, "reason": "sama"}') == 1
