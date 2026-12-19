# AI Engineer Handbook

Belajar AI Engineering dengan diagram yang bisa dijalankan, simulator yang menghitung langsung di browser, kode yang membandingkan beberapa framework, dan kuis. Bahasa Indonesia, istilah teknis tetap Inggris.

| Modul | Isi | Status |
| --- | --- | --- |
| RAG | Ingestion sampai production, 14 bab | Tersedia |
| Agents | Tool calling, ReAct, pola workflow, memori, multi-agent, MCP, evaluasi, keamanan, 10 bab | Tersedia |
| Evaluation dan LLMOps | Dataset evaluasi, LLM-as-judge, gate rilis, tracing, versioning prompt, drift, biaya dan cache, 9 bab | Tersedia |
| Fine-tuning | Kapan perlu, data, LoRA dan QLoRA, training loop, evaluasi, embedding, DPO, serving, 9 bab | Tersedia |

## Isi repo

```
content/docs/        Bab dalam MDX
components/sim/      Simulator (chunking playground, ...)
components/diagram/  Diagram yang bisa dijalankan langkah demi langkah
components/learn/    Kuis, stepper, kotak analogi
lib/                 Logika simulator, terpisah dari UI dan diuji
snippets/            Kode contoh per bab, diimpor ke halaman dan diuji dengan pytest
scripts/precompute/  Skrip offline yang menyiapkan data contoh
data/                Pedoman Akademik UNESA 2024 yang sudah di-parse (contoh di semua bab)
tests/               Vitest untuk lib/, pytest untuk snippets/
```

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit test logika simulator
npm run build      # export statis ke out/
```

Snippet Python diuji tanpa API key, memakai embedder bag-of-words dan LLM palsu:

```bash
uv venv --python 3.12
uv pip install -r snippets/requirements-test.txt
uv run pytest -q
```

Tidak ada CI. Sebelum push, jalankan `npm run check` (lint, cek tipe, Vitest, build) dan `uv run pytest -q`.

Data rekaman model (embedding, jawaban LLM, jejak agent, rekaman LLMOps, hasil fine-tuning) dibuat sekali dengan skrip di `scripts/precompute/`, lalu disimpan di `public/data/`. Rekaman LLMOps dan fine-tuning dijalankan di mesin lokal dengan `uv run python scripts/precompute/run_local.py`.

## Prinsip

- Tidak ada panggilan LLM dari web. Hitungan ringan jalan di browser, hitungan berat (embedding, output LLM) dihitung sekali secara offline lalu disimpan.
- Setiap kode di halaman berasal dari `snippets/` dan lolos test (pytest) dengan versi library yang di-pin.
- Setiap klaim teknis menautkan ke paper asli atau dokumentasi resmi.

Dibangun dengan Next.js dan [Fumadocs](https://fumadocs.dev).
