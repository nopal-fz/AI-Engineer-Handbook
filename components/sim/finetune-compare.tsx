'use client';

import { useMemo, useState } from 'react';
import type { FinetuneData } from '@/lib/finetune';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

type Emb = { queries: { id: string; vec: number[] }[]; chunks: { id: string; vec: number[] }[] };
type Corpus = { chunks: { id: string; section: string }[] };

/** Base model vs LoRA vs plain dense retrieval on the same 73 questions. */
export function FinetuneCompare() {
  const ft = useJson<FinetuneData>('/data/finetune.json');
  const emb = useJson<Emb>('/data/embeddings.json');
  const corpus = useJson<Corpus>('/data/corpus.json');
  const [filter, setFilter] = useState<'semua' | 'beda'>('beda');

  const rows = useMemo(() => {
    if (!ft.data || !emb.data || !corpus.data) return null;
    const tuned = Object.fromEntries(ft.data.runs.mid.tuned.map((p) => [p.id, p]));
    const base = Object.fromEntries(ft.data.base.map((p) => [p.id, p]));
    const qv = Object.fromEntries(emb.data.queries.map((q) => [q.id, q.vec]));
    const sec = corpus.data.chunks.map((c) => c.section);
    return ft.data.golden.map((g) => {
      const scores = emb.data!.chunks.map((c) => c.vec.reduce((s, x, i) => s + x * qv[g.id][i], 0));
      const top = sec[scores.indexOf(Math.max(...scores))];
      return { g, base: base[g.id], tuned: tuned[g.id], retrieval: g.answerable ? top : null, retrievalOk: g.answerable ? g.gold.includes(top) : null };
    });
  }, [ft.data, emb.data, corpus.data]);

  if (ft.error || emb.error || corpus.error) return <PendingRecording />;
  if (!rows || !ft.data) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const ans = rows.filter((r) => r.g.answerable);
  const un = rows.filter((r) => !r.g.answerable);
  const rate = (xs: boolean[]) => `${((xs.filter(Boolean).length / xs.length) * 100).toFixed(1)}%`;
  const shown = filter === 'beda' ? rows.filter((r) => r.base.correct !== r.tuned.correct) : rows;
  const cell = (ok: boolean | null, text: string | null) =>
    ok === null ? <span className="text-fd-muted-foreground">tidak dihitung</span> : <span className={ok ? 'text-good' : 'text-bad'}>{text}</span>;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-xs">
          <thead>
            <tr className="border-b border-fd-border text-left">
              <th className="p-2 font-medium">Cara</th>
              <th className="p-2 font-medium">58 pertanyaan ada di pedoman</th>
              <th className="p-2 font-medium">15 di luar pedoman (harus TIDAK ADA)</th>
              <th className="p-2 font-medium">Output di luar daftar</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-fd-border/60">
              <td className="p-2">Qwen 0.5B tanpa tuning</td>
              <td className="p-2 font-mono">{rate(ans.map((r) => r.base.correct))}</td>
              <td className="p-2 font-mono">{rate(un.map((r) => r.base.correct))}</td>
              <td className="p-2 font-mono">{rate(rows.map((r) => r.base.pred === 'LAINNYA'))}</td>
            </tr>
            <tr className="border-b border-fd-border/60">
              <td className="p-2">Qwen 0.5B + LoRA</td>
              <td className="p-2 font-mono">{rate(ans.map((r) => r.tuned.correct))}</td>
              <td className="p-2 font-mono">{rate(un.map((r) => r.tuned.correct))}</td>
              <td className="p-2 font-mono">{rate(rows.map((r) => r.tuned.pred === 'LAINNYA'))}</td>
            </tr>
            <tr>
              <td className="p-2">Retrieval dense e5 (top 1), tanpa training</td>
              <td className="p-2 font-mono">{rate(ans.map((r) => !!r.retrievalOk))}</td>
              <td className="p-2 text-fd-muted-foreground">tidak bisa menolak</td>
              <td className="p-2 text-fd-muted-foreground">tidak berlaku</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['beda', 'Hasil berubah setelah tuning'],
            ['semua', 'Semua pertanyaan'],
          ] as const
        ).map(([k, t]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-md border px-2.5 py-1 ${filter === k ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border'}`}>
            {t}
          </button>
        ))}
      </div>
      <ul className="max-h-96 space-y-1.5 overflow-y-auto">
        {shown.map((r) => (
          <li key={r.g.id} className="rounded-lg border border-fd-border p-2.5 text-xs">
            <p className="font-medium">
              <span className="font-mono text-fd-muted-foreground">{r.g.id}</span> {r.g.question}
            </p>
            <p className="mt-0.5 text-fd-muted-foreground">Benar: {r.g.gold.join(' atau ')}</p>
            <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-3">
              <p>Dasar: {cell(r.base.correct, r.base.pred === 'LAINNYA' ? `"${r.base.raw.slice(0, 60)}"` : r.base.pred)}</p>
              <p>LoRA: {cell(r.tuned.correct, r.tuned.pred === 'LAINNYA' ? `"${r.tuned.raw.slice(0, 60)}"` : r.tuned.pred)}</p>
              <p>Retrieval: {cell(r.retrievalOk, r.retrieval)}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        LoRA learning rate 2e-4. Prompt sama untuk model dasar dan LoRA: daftar {ft.data.sections.length + 1} pilihan bagian dan pertanyaannya. Retrieval memakai embedding yang sama dengan modul RAG dan dihitung langsung di browser.
      </p>
    </div>
  );
}
