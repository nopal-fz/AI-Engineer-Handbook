# AI Engineer Handbook

Belajar AI Engineering dengan diagram yang bisa dijalankan, simulator yang menghitung langsung di browser, kode yang membandingkan beberapa framework, dan kuis. Bahasa Indonesia, istilah teknis tetap Inggris.

Modul pertama: **RAG**, dari ingestion sampai production, dalam 14 bab.

| Bab | Status |
| --- | --- |
| 0 sampai 9 dan 12: dari Kenapa RAG sampai Jenis-jenis RAG, plus Framework | Tersedia |
| 10, 11, 13: Evaluasi, Production, Interview | Sedang ditulis |

## Isi repo

```
content/docs/        Bab dalam MDX
components/sim/      Simulator (chunking playground, ...)
components/diagram/  Diagram yang bisa dijalankan langkah demi langkah
components/learn/    Kuis, stepper, kotak analogi
lib/                 Logika simulator, terpisah dari UI dan diuji
snippets/            Kode contoh per bab, diimpor ke halaman dan dijalankan di CI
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
pip install -r snippets/requirements-test.txt
pytest -q
```

## Prinsip

- Tidak ada panggilan LLM dari web. Hitungan ringan jalan di browser, hitungan berat (embedding, output LLM) dihitung sekali secara offline lalu disimpan.
- Setiap kode di halaman berasal dari `snippets/` dan lolos test di CI dengan versi library yang di-pin.
- Setiap klaim teknis menautkan ke paper asli atau dokumentasi resmi.

Dibangun dengan Next.js dan [Fumadocs](https://fumadocs.dev).
