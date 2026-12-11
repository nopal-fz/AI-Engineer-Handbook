'use client';

import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

type Stage = {
  id: string;
  label: string;
  short: string;
  detail: string;
  example: string;
  href?: string;
};

const indexing: Stage[] = [
  {
    id: 'docs',
    label: 'Dokumen',
    short: 'Sumber pengetahuan',
    detail: 'PDF, halaman web, tabel, atau database yang jadi satu-satunya sumber jawaban. Kualitas jawaban tidak akan melebihi kualitas sumber ini.',
    example: 'Pedoman Akademik UNESA 2024, 26 halaman PDF.',
  },
  {
    id: 'parse',
    label: 'Parsing',
    short: 'PDF jadi teks',
    detail: 'Mengekstrak teks beserta struktur (judul bagian, halaman, tabel). Tabel yang rusak di sini tidak bisa diselamatkan tahap berikutnya.',
    example: 'Teks per halaman, lengkap dengan nomor halaman.',
    href: '/docs/rag/ingestion',
  },
  {
    id: 'chunk',
    label: 'Chunking',
    short: 'Teks dipotong',
    detail: 'Teks dipotong jadi bagian kecil supaya bisa dicari dan muat di prompt. Potongan yang mencampur dua topik membuat retrieval dan jawaban sama-sama kacau.',
    example: '30 chunk, dipotong per bagian (D. Beban dan Masa Studi, E. Kalender Akademik, ...).',
    href: '/docs/rag/chunking',
  },
  {
    id: 'embed',
    label: 'Embedding',
    short: 'Teks jadi vektor',
    detail: 'Setiap chunk diubah jadi vektor angka. Teks yang maknanya mirip menghasilkan vektor yang berdekatan.',
    example: 'multilingual-e5-small: tiap chunk jadi 384 angka.',
    href: '/docs/rag/embeddings',
  },
  {
    id: 'index',
    label: 'Vector index',
    short: 'Disimpan untuk dicari',
    detail: 'Vektor disimpan di struktur yang bisa dicari cepat (HNSW, IVF) bersama metadata seperti bagian dan halaman.',
    example: 'Qdrant in-memory dengan metadata BAB, bagian, halaman.',
    href: '/docs/rag/indexing',
  },
];

const query: Stage[] = [
  {
    id: 'question',
    label: 'Pertanyaan',
    short: 'Input user',
    detail: 'Pertanyaan apa adanya dari user, sering pendek, santai, atau ambigu.',
    example: '"Maksimal berapa semester kuliah S1 di Unesa?"',
  },
  {
    id: 'transform',
    label: 'Query transform',
    short: 'Opsional',
    detail: 'Menulis ulang pertanyaan supaya lebih mudah dicari: diperjelas, dipecah, atau dibuat beberapa versi.',
    example: '"masa studi maksimal program sarjana S-1"',
    href: '/docs/rag/query-transformation',
  },
  {
    id: 'retrieve',
    label: 'Retrieval',
    short: 'Ambil kandidat',
    detail: 'Mencari chunk yang paling relevan, lewat kemiripan vektor, kata kunci (BM25), atau gabungan keduanya.',
    example: 'Kandidat teratas: D. Beban dan Masa Studi (hlm. 5).',
    href: '/docs/rag/retrieval',
  },
  {
    id: 'rerank',
    label: 'Reranking',
    short: 'Urutkan ulang',
    detail: 'Model yang lebih teliti (cross-encoder) menilai ulang pasangan pertanyaan dan chunk, lalu menyusun urutan baru.',
    example: 'Kandidat diurutkan ulang, chunk teratas dipilih.',
    href: '/docs/rag/post-retrieval',
  },
  {
    id: 'prompt',
    label: 'Prompt',
    short: 'Konteks + instruksi',
    detail: 'Chunk terpilih dimasukkan ke prompt bersama instruksi: jawab hanya dari konteks, sebut sumber, bilang tidak tahu kalau tidak ada.',
    example: 'Instruksi + teks bagian D + pertanyaan.',
    href: '/docs/rag/generation',
  },
  {
    id: 'llm',
    label: 'LLM',
    short: 'Menyusun jawaban',
    detail: 'LLM membaca prompt dan menulis jawaban. Tanpa konteks yang tepat, di sinilah halusinasi terjadi.',
    example: 'Model membaca kalimat "masa studi di UNESA maksimal 14 semester".',
    href: '/docs/rag/generation',
  },
  {
    id: 'answer',
    label: 'Jawaban',
    short: 'Dengan sumber',
    detail: 'Jawaban yang bisa dicek, dengan sitasi ke dokumen asli.',
    example: '"Maksimal 14 semester (Pedoman Akademik, hlm. 5)."',
  },
];

const all = [...indexing, ...query];

// Chapters that are already published; other links show as coming soon.
const published = new Set([
  '/docs/rag/kenapa-rag',
  '/docs/rag/ingestion',
  '/docs/rag/chunking',
  '/docs/rag/embeddings',
  '/docs/rag/indexing',
  '/docs/rag/retrieval',
  '/docs/rag/query-transformation',
  '/docs/rag/post-retrieval',
  '/docs/rag/generation',
]);

function Node({
  stage,
  active,
  lit,
  onSelect,
}: {
  stage: Stage;
  active: boolean;
  lit: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`relative h-full w-full min-w-0 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-fd-ring ${
        active
          ? 'border-fd-primary bg-amber-soft'
          : lit
            ? 'border-fd-primary/60 bg-fd-card'
            : 'border-fd-border bg-fd-card hover:border-fd-primary/50'
      }`}
    >
      <span className="block truncate text-[13px] font-semibold leading-tight">{stage.label}</span>
      <span className="mt-0.5 block truncate text-[11px] text-fd-muted-foreground">{stage.short}</span>
    </button>
  );
}

function Arrow() {
  return (
    <span aria-hidden className="hidden shrink-0 self-center text-fd-muted-foreground md:block">
      <svg width="14" height="10" viewBox="0 0 14 10" fill="none">
        <path d="M0 5h12M8 1l4 4-4 4" stroke="currentColor" strokeWidth="1.25" />
      </svg>
    </span>
  );
}

export function PipelineMap() {
  const [selected, setSelected] = useState<string>('chunk');
  const [running, setRunning] = useState(false);
  const [runIndex, setRunIndex] = useState(-1);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!running) return;
    if (runIndex >= query.length - 1) {
      const done = setTimeout(() => setRunning(false), 1400);
      return () => clearTimeout(done);
    }
    const t = setTimeout(() => {
      const next = runIndex + 1;
      setRunIndex(next);
      setSelected(query[next].id);
    }, runIndex < 0 ? 0 : 1400);
    return () => clearTimeout(t);
  }, [running, runIndex]);

  const stage = all.find((s) => s.id === selected) ?? all[0];
  const litIds = new Set(running || runIndex >= 0 ? query.slice(0, runIndex + 1).map((s) => s.id) : []);

  const start = () => {
    setRunIndex(-1);
    setRunning(true);
  };

  return (
    <div className="not-prose rounded-xl border border-fd-border bg-fd-card/60 p-4 md:p-5">
      <div className="space-y-5">
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fd-muted-foreground">
              Indexing · sekali di awal, diulang saat dokumen berubah
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:items-stretch md:gap-1.5">
            {indexing.map((s, i) => (
              <div key={s.id} className="contents md:flex md:flex-1 md:items-stretch md:gap-1.5">
                <div className="md:flex-1">
                  <Node stage={s} active={selected === s.id} lit={false} onSelect={() => setSelected(s.id)} />
                </div>
                {i < indexing.length - 1 && <Arrow />}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-fd-muted-foreground">
          <span className="h-px flex-1 bg-fd-border" />
          <span className="font-mono">index dipakai oleh Retrieval</span>
          <span className="h-px flex-1 bg-fd-border" />
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fd-muted-foreground">
              Query · setiap pertanyaan
            </p>
            <button
              type="button"
              onClick={start}
              disabled={running}
              className="rounded-md bg-fd-primary px-3 py-1.5 text-xs font-medium text-fd-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {running ? 'Berjalan...' : runIndex >= 0 ? 'Jalankan lagi' : 'Jalankan satu pertanyaan'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:flex md:items-stretch md:gap-1.5">
            {query.map((s, i) => (
              <div key={s.id} className="contents md:flex md:flex-1 md:items-stretch md:gap-1.5">
                <div className="md:flex-1">
                  <Node
                    stage={s}
                    active={selected === s.id}
                    lit={litIds.has(s.id)}
                    onSelect={() => {
                      setRunning(false);
                      setSelected(s.id);
                    }}
                  />
                </div>
                {i < query.length - 1 && <Arrow />}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-fd-border px-3 py-2 text-[12px] text-fd-muted-foreground">
          <span className="font-semibold text-fd-foreground">Evaluasi</span> mengukur setiap tahap di atas: apakah
          chunk yang benar terambil, dan apakah jawabannya setia pada konteks.{' '}
<Link href="/docs/rag/evaluasi" className="text-fd-primary underline-offset-2 hover:underline">
            Bab 10
          </Link>
        </div>
      </div>

      <div className="mt-5 min-h-[132px] rounded-lg bg-fd-muted/70 p-4" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={stage.id}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-heading text-base font-semibold">{stage.label}</h4>
              {stage.href &&
                (published.has(stage.href) ? (
                  <Link href={stage.href} className="text-xs text-fd-primary underline-offset-2 hover:underline">
                    Buka babnya
                  </Link>
                ) : (
                  <span className="text-xs text-fd-muted-foreground">Babnya menyusul</span>
                ))}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed">{stage.detail}</p>
            <p className="mt-2 font-mono text-[12px] text-fd-muted-foreground">
              <span className="text-fd-primary">contoh</span> {stage.example}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
