"""Run every recording for the LLMOps and Fine-tuning modules on your own machine, in order.

Each step writes its result to tmp/ and is skipped when that file already exists, so the script
can be stopped and started again without losing finished work. At the end it writes
public/data/llmops.json and public/data/finetune.json.

    uv run python scripts/precompute/run_local.py            # everything
    uv run python scripts/precompute/run_local.py finetune   # only the fine-tuning part
"""

import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / "tmp"
OPS = ROOT / "scripts" / "precompute" / "record_llmops.py"
FT = ROOT / "scripts" / "precompute" / "finetune.py"

STEPS = {
    "finetune": [
        ("embed", [FT, "embed"], TMP / "embed.json"),
        ("lora lr 2e-4 (juga model dasar)", [FT, "lora", "2e-4", "mid"], TMP / "lora-mid.json"),
        ("lora lr 2e-5", [FT, "lora", "2e-5", "low"], TMP / "lora-low.json"),
        ("lora lr 2e-3", [FT, "lora", "2e-3", "high"], TMP / "lora-high.json"),
        ("gabung fine-tuning", [FT, "merge"], None),
    ],
    "llmops": [
        ("jawaban prompt v1", [OPS, "gen", "v1"], TMP / "gen-v1.json"),
        ("jawaban prompt v2", [OPS, "gen", "v2"], TMP / "gen-v2.json"),
        ("penilai untuk v1", [OPS, "judge", "v1"], TMP / "judge-v1.json"),
        ("penilai untuk v2", [OPS, "judge", "v2"], TMP / "judge-v2.json"),
        ("gabung llmops", [OPS, "merge"], None),
    ],
}


def main() -> None:
    parts = sys.argv[1:] or ["finetune", "llmops"]
    TMP.mkdir(exist_ok=True)
    failed = []
    for part in parts:
        for name, args, out in STEPS[part]:
            if out is not None and out.exists():
                print(f"[lewati] {name}: {out.name} sudah ada", flush=True)
                continue
            print(f"[mulai] {name}", flush=True)
            t0 = time.perf_counter()
            # A failed step is reported and the rest still run, so one bug does not waste the whole session.
            code = subprocess.run([sys.executable, *map(str, args)], cwd=ROOT, env={**os.environ, "PYTHONIOENCODING": "utf-8"}).returncode
            status = "selesai" if code == 0 else f"GAGAL (kode {code})"
            print(f"[{status}] {name} dalam {(time.perf_counter() - t0) / 60:.1f} menit", flush=True)
            if code:
                failed.append(name)
    if failed:
        print("Langkah yang gagal: " + ", ".join(failed))
        sys.exit(1)
    print("Semua selesai. Hasil ada di public/data/finetune.json dan public/data/llmops.json.")


if __name__ == "__main__":
    main()
