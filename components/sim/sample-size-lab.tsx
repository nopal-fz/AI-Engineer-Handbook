'use client';

import { useState } from 'react';
import { wilson } from '@/lib/llmops';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

/** How wide the 95% interval of an accuracy is for a given number of questions. */
export function SampleSizeLab() {
  const [n, setN] = useState(73);
  const [acc, setAcc] = useState(0.8);
  const correct = Math.round(acc * n);
  const [lo, hi] = wilson(correct, n);
  const sizes = [20, 50, 73, 100, 200, 500, 1000];
  const W = 520;
  const X = (v: number) => 20 + v * (W - 40);

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Jumlah pertanyaan di dataset</span>
            <span className="font-mono">{n}</span>
          </span>
          <input type="range" min={10} max={1000} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Akurasi yang terukur</span>
            <span className="font-mono">{pct(acc)}</span>
          </span>
          <input type="range" min={0.5} max={0.99} step={0.01} value={acc} onChange={(e) => setAcc(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
        </label>
      </div>

      <svg viewBox={`0 0 ${W} 70`} className="w-full rounded-lg border border-fd-border bg-fd-background" role="img" aria-label="Interval kepercayaan 95% untuk akurasi">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={X(v)} x2={X(v)} y1={14} y2={50} stroke="var(--color-fd-border)" />
            <text x={X(v)} y={64} textAnchor="middle" fontSize="10" fill="var(--color-fd-muted-foreground)">
              {v * 100}%
            </text>
          </g>
        ))}
        <rect x={X(lo)} y={24} width={Math.max(X(hi) - X(lo), 2)} height={16} rx={4} fill="var(--color-amber-soft)" stroke="var(--color-fd-primary)" />
        <line x1={X(correct / n)} x2={X(correct / n)} y1={18} y2={46} stroke="var(--color-fd-primary)" strokeWidth={2} />
      </svg>

      <p className="text-sm">
        {correct} benar dari {n}: akurasi {pct(correct / n)}, tapi angka sebenarnya kemungkinan besar ada di antara{' '}
        <strong>{pct(lo)}</strong> dan <strong>{pct(hi)}</strong> (lebar {((hi - lo) * 100).toFixed(1)} poin persen).
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="border-b border-fd-border text-left">
              <th className="p-2 font-medium">Jumlah pertanyaan</th>
              {sizes.map((s) => (
                <th key={s} className="p-2 font-mono font-medium">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-2">Lebar interval di akurasi {pct(acc)}</td>
              {sizes.map((s) => {
                const [a, b] = wilson(Math.round(acc * s), s);
                return (
                  <td key={s} className="p-2 font-mono">
                    {((b - a) * 100).toFixed(1)}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Interval Wilson 95%. Golden set di handbook ini berisi 73 pertanyaan. Perbedaan dua versi yang lebih kecil dari lebar interval biasanya belum bisa dibedakan dari kebetulan.
      </p>
    </div>
  );
}
