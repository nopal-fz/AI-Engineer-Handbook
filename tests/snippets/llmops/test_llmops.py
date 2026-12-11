"""Evaluation & LLMOps snippets: dataset, judge calibration, CI gate, tracing, prompts, drift, latency."""

import numpy as np
import pytest

from snippets.llmops.ci import plain as ci
from snippets.llmops.cost import latency
from snippets.llmops.dataset import plain as dataset
from snippets.llmops.judge import plain as judge
from snippets.llmops.monitoring import drift
from snippets.llmops.prompts import registry
from snippets.llmops.tracing import otel_version as otel
from snippets.llmops.tracing import plain as tracing


def test_dedupe_stratify_synthesize_and_interval():
    vecs = np.array([[1, 0], [0.999, 0.0447], [0, 1]], dtype=float)
    vecs /= np.linalg.norm(vecs, axis=1, keepdims=True)
    items = [{"q": "a"}, {"q": "a lagi"}, {"q": "b"}]
    assert [x["q"] for x in dataset.dedupe(items, vecs)] == ["a", "b"]
    pool = [{"style": s, "i": i} for i, s in enumerate(["formal"] * 10 + ["casual"] * 3)]
    sample = dataset.stratified_sample(pool, "style", per_group=3)
    assert sorted(x["style"] for x in sample) == ["casual"] * 3 + ["formal"] * 3
    assert dataset.synthesize("teks", lambda p: "1. Apa A?\n2. Apa B?\n3. Apa C?\n4. Apa D?") == ["Apa A?", "Apa B?", "Apa C?"]
    lo, hi = dataset.wilson_interval(45, 50)
    assert lo == pytest.approx(0.786, abs=0.002) and hi == pytest.approx(0.957, abs=0.002)
    lo2, hi2 = dataset.wilson_interval(450, 500)
    assert hi2 - lo2 < hi - lo  # more questions, narrower interval


def test_judge_parsing_kappa_and_swap():
    assert judge.judge("q", "c", "a", lambda p: "Label: SALAH karena ...") == "SALAH"
    assert judge.judge("q", "c", "a", lambda p: "menolak") == "MENOLAK"
    assert judge.judge("q", "c", "a", lambda p: "entahlah") == "TIDAK_JELAS"
    human = ["BENAR", "BENAR", "SALAH", "MENOLAK", "SALAH", "BENAR"]
    assert judge.cohen_kappa(human, human) == 1.0
    always = ["BENAR"] * 6
    assert judge.cohen_kappa(human, always) == pytest.approx(0.0)
    assert judge.confusion(["BENAR", "SALAH"], ["BENAR", "BENAR"]) == {("BENAR", "BENAR"): 1, ("SALAH", "BENAR"): 1}
    first_slot = lambda p: "1"  # a judge that always prefers whatever comes first
    assert judge.pairwise_with_swap("q", "JWB_A", "JWB_B", first_slot) == "seri"
    prefers_a = lambda p: "1" if p.index("JWB_A") < p.index("JWB_B") else "2"
    assert judge.pairwise_with_swap("q", "JWB_A", "JWB_B", prefers_a) == "a"


def test_paired_comparison_and_gate():
    base = [1] * 60 + [0] * 13
    same = list(base)
    assert ci.mcnemar_p(base, same) == 1.0
    assert ci.gate(base, same)[0]
    worse = [0] * 15 + base[15:]
    ok, msg = ci.gate(base, worse)
    assert not ok and "McNemar" in msg
    assert ci.mcnemar_p(base, worse) < 0.001
    diff, lo, hi = ci.paired_bootstrap(base, worse)
    assert diff == pytest.approx(-15 / 73) and lo <= diff <= hi


def fake_retrieve(q):
    return ["c1", "c2"]


def fake_generate(q, chunks):
    return "jawaban", 120, 8


def test_plain_tracer_nests_spans():
    tracing.SPANS.clear()
    assert tracing.answer("q", fake_retrieve, fake_generate) == "jawaban"
    by = {s["name"]: s for s in tracing.SPANS}
    assert by["retrieve"]["parent"] == by["rag"]["id"] and by["generate"]["parent"] == by["rag"]["id"]
    assert by["generate"]["attributes"] == {"tokens_in": 120, "tokens_out": 8}
    assert by["rag"]["parent"] is None and by["rag"]["ms"] >= by["retrieve"]["ms"]


def test_otel_exports_spans_with_genai_attributes():
    otel.exporter.clear()
    otel.answer("q", fake_retrieve, fake_generate)
    spans = {s.name: s for s in otel.exporter.get_finished_spans()}
    assert set(spans) == {"rag", "retrieve", "generate"}
    assert spans["generate"].parent.span_id == spans["rag"].context.span_id
    assert spans["generate"].attributes["gen_ai.usage.input_tokens"] == 120


def test_prompt_registry(tmp_path):
    (tmp_path / "qa").mkdir()
    (tmp_path / "qa" / "v1.txt").write_text("Konteks: {context}\nPertanyaan: {question}", encoding="utf-8")
    p = registry.load(tmp_path, "qa", "v1")
    assert p.render(context="X", question="Y") == "Konteks: X\nPertanyaan: Y"
    rec = registry.log_record(p, "Y", "Z")
    assert rec["version"] == "v1" and len(rec["sha"]) == 10
    p2 = registry.Prompt("qa", "v1", p.template + " ")
    assert p2.sha != p.sha  # a silent edit is visible even when the version label did not change


def test_drift_signals():
    assert drift.psi(["a"] * 50 + ["b"] * 50, ["a"] * 50 + ["b"] * 50) == pytest.approx(0)
    assert drift.psi(["a"] * 90 + ["b"] * 10, ["a"] * 40 + ["b"] * 60) > 0.25
    base = np.array([[1.0, 0.0], [0.9, 0.1]])
    assert drift.centroid_shift(base, base) == pytest.approx(0, abs=1e-9)
    assert drift.centroid_shift(base, np.array([[0.0, 1.0]])) > 0.8
    assert drift.rate_alert([False] * 5 + [True] * 3, window=4, threshold=0.5) == [7]


def test_latency_and_cost():
    assert latency.percentile([1, 2, 3, 4], 50) == 2.5
    assert latency.percentile(list(range(1, 101)), 95) == pytest.approx(95.05)
    traces = [{"spans": [{"name": "retrieve", "ms": m}, {"name": "generate", "ms": 10 * m}]} for m in (1, 2, 3)]
    assert latency.breakdown(traces)["generate"]["p50"] == 20
    assert latency.cost(1_000_000, 500_000, 0.2, 0.8) == pytest.approx(0.6)
