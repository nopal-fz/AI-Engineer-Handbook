'use client';

import { useState } from 'react';
import { hitAtK, ndcgAtK, precisionAtK, reciprocalRank, recallAtK } from '@/lib/metrics';

type Item = { id: string; label: string; relevant: boolean };

const START: Item[] = [
  { id: 'g', label: 'G. Status Non-aktif (N)', relevant: false },
  { id: 'h', label: 'H. Status Cuti Akademik', relevant: true },
  { id: 'e', label: 'E. Kalender Akademik', relevant: false },
  { id: 'l', label: 'L. Defer / Tunda kuliah', relevant: false },
  { id: 'd', label: 'D. Beban dan Masa Studi', relevant: false },
  { id: 'k', label: 'K. Status Drop Out', relevant: false },
];

export function MetricCalculator() {
  const [items, setItems] = useState<Item[]>(START);
  const [k, setK] = useState(3);
  const rel = items.map((i) => i.relevant);
  const total = rel.filter(Boolean).length;

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };

  const metrics = [
    { name: `hit@${k}`, value: hitAtK(rel, k), how: `1 kalau ada chunk relevan di ${k} teratas, 0 kalau tidak` },
    { name: `recall@${k}`, value: recallAtK(rel, k), how: `chunk relevan di ${k} teratas ÷ semua chunk relevan (${total})` },
    { name: `precision@${k}`, value: precisionAtK(rel, k), how: `chunk relevan di ${k} teratas ÷ ${k}` },
    { name: 'MRR (satu pertanyaan)', value: reciprocalRank(rel), how: '1 ÷ posisi chunk relevan pertama' },
    { name: `nDCG@${k}`, value: ndcgAtK(rel, k), how: 'menghargai chunk relevan di posisi atas, dibanding urutan ideal' },
  ];

  return (
    <div className="not-prose grid grid-cols-1 gap-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-5">
      <div>
        <p className="text-xs text-fd-muted-foreground">
          Hasil retrieval untuk &ldquo;bisa ga cuti pas semester 1?&rdquo;. Klik nama untuk menandai relevan, pakai panah
          untuk mengubah urutan.
        </p>
        <ol className="mt-3 space-y-1.5">
          {items.map((it, i) => (
            <li
              key={it.id}
              className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${
                i < k ? 'border-fd-primary/50' : 'border-fd-border opacity-70'
              } ${it.relevant ? 'bg-good/10' : 'bg-fd-background'}`}
            >
              <span className="w-4 font-mono text-fd-muted-foreground">{i + 1}</span>
              <button
                type="button"
                onClick={() => setItems(items.map((x) => (x.id === it.id ? { ...x, relevant: !x.relevant } : x)))}
                aria-pressed={it.relevant}
                className="min-w-0 flex-1 truncate text-left"
              >
                {it.relevant ? '✓ ' : ''}
                {it.label}
              </button>
              <button type="button" aria-label={`Naikkan ${it.label}`} onClick={() => move(i, -1)} className="rounded border border-fd-border px-1.5">
                ↑
              </button>
              <button type="button" aria-label={`Turunkan ${it.label}`} onClick={() => move(i, 1)} className="rounded border border-fd-border px-1.5">
                ↓
              </button>
            </li>
          ))}
        </ol>
        <label className="mt-3 block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">k</span>
            <span className="font-mono">{k}</span>
          </span>
          <input
            type="range"
            min={1}
            max={items.length}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
            className="mt-1 w-full accent-[var(--color-fd-primary)]"
          />
        </label>
      </div>
      <div>
        <table className="w-full text-left text-sm">
          <tbody>
            {metrics.map((m) => (
              <tr key={m.name} className="border-b border-fd-border/60 align-top">
                <td className="py-2 pr-3 font-medium">{m.name}</td>
                <td className="py-2 pr-3 font-mono">{m.value.toFixed(3)}</td>
                <td className="py-2 text-xs text-fd-muted-foreground">{m.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs leading-relaxed text-fd-muted-foreground">
          Untuk banyak pertanyaan, setiap metrik dirata-rata. MRR adalah rata-rata reciprocal rank. Coba tandai dua chunk
          sebagai relevan: hit@k tidak berubah, tapi recall dan nDCG ikut menilai chunk kedua.
        </p>
      </div>
    </div>
  );
}
