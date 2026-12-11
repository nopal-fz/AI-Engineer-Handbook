"""Gate evaluasi di CI: gagalkan build kalau metrik turun di bawah ambang yang disepakati."""

import json
from pathlib import Path


def check_thresholds(metrics: dict, thresholds: dict) -> list[str]:
    """Kembalikan daftar pelanggaran; kosong berarti lolos."""
    return [
        f"{name}: {metrics.get(name, 0):.3f} < {minimum:.3f}"
        for name, minimum in thresholds.items()
        if metrics.get(name, 0) < minimum
    ]


def gate(metrics: dict, thresholds_file: str = "thresholds.json") -> None:
    failures = check_thresholds(metrics, json.loads(Path(thresholds_file).read_text()))
    if failures:
        raise SystemExit("Evaluasi gagal:\n" + "\n".join(failures))


# Contoh di test CI:
# def test_retrieval_quality():
#     metrics = evaluate_retrieval(golden, retrieve)
#     assert not check_thresholds(metrics, {"hit@1": 0.85, "hit@3": 0.95})
