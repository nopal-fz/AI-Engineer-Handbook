'use client';

import { useState } from 'react';
import { memoryTokens, type MemoryStrategy } from '@/lib/agent';

const W = 520;
const H = 220;
const PAD = { l: 52, r: 12, t: 12, b: 30 };
const LINES: { key: MemoryStrategy; label: string; color: string }[] = [
  { key: 'full', label: 'Riwayat penuh', color: 'var(--color-bad)' },
  { key: 'summary', label: 'Ringkasan + jendela', color: 'var(--color-sky)' },
  { key: 'window', label: 'Jendela geser', color: 'var(--color-good)' },
];

function Slider({ label, value, min, max, step, onChange, unit }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between">
        <span className="font-medium">{label}</span>
        <span className="font-mono">
          {value.toLocaleString('id-ID')}
          {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
    </label>
  );
}

export function MemoryCalculator() {
  const [turns, setTurns] = useState(30);
  const [perTurn, setPerTurn] = useState(400);
  const [keep, setKeep] = useState(6);
  const [summary, setSummary] = useState(300);
  const system = 500;
  const m = memoryTokens(turns, { system, perTurn, keep, summary });
  const max = Math.max(...m.full);
  const X = (i: number) => PAD.l + (turns > 1 ? (i / (turns - 1)) * (W - PAD.l - PAD.r) : 0);
  const Y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const total = (k: MemoryStrategy) => m[k].reduce((a, b) => a + b, 0);
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Slider label="Jumlah giliran percakapan" value={turns} min={2} max={80} step={1} onChange={setTurns} />
        <Slider label="Token per giliran (pesan + balasan)" value={perTurn} min={100} max={2000} step={50} onChange={setPerTurn} />
        <Slider label="Giliran terakhir yang disimpan utuh" value={keep} min={1} max={20} step={1} onChange={setKeep} />
        <Slider label="Panjang ringkasan" value={summary} min={50} max={1500} step={50} onChange={setSummary} unit=" token" />
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-fd-border bg-fd-background" role="img" aria-label="Token prompt per giliran untuk tiga strategi memori">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={Y(t)} y2={Y(t)} stroke="var(--color-fd-border)" />
            <text x={PAD.l - 6} y={Y(t) + 3} textAnchor="end" fontSize="10" fill="var(--color-fd-muted-foreground)">
              {t.toLocaleString('id-ID')}
            </text>
          </g>
        ))}
        <text x={W - PAD.r} y={H - 8} textAnchor="end" fontSize="10" fill="var(--color-fd-muted-foreground)">
          giliran ke-{turns}
        </text>
        <text x={PAD.l} y={H - 8} fontSize="10" fill="var(--color-fd-muted-foreground)">
          giliran ke-1
        </text>
        {LINES.map((l) => (
          <path
            key={l.key}
            d={m[l.key].map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}
            fill="none"
            stroke={l.color}
            strokeWidth="2"
          />
        ))}
      </svg>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {LINES.map((l) => (
          <div key={l.key} className="rounded-lg border border-fd-border p-2.5">
            <p className="flex items-center gap-1.5 font-medium">
              <span className="inline-block h-2 w-3 rounded-sm" style={{ background: l.color }} />
              {l.label}
            </p>
            <p className="mt-1 font-mono">{m[l.key][turns - 1].toLocaleString('id-ID')} token di giliran terakhir</p>
            <p className="font-mono text-fd-muted-foreground">{total(l.key).toLocaleString('id-ID')} token total</p>
            <p className="mt-1 text-fd-muted-foreground">
              {l.key === 'full'
                ? 'Semua fakta tetap ada, sampai melewati context window.'
                : l.key === 'window'
                  ? turns > keep + 1
                    ? `Fakta dari giliran 1 sampai ${turns - keep - 1} sudah hilang.`
                    : 'Belum ada yang terbuang.'
                  : 'Fakta lama tersisa sebatas yang masuk ringkasan.'}
            </p>
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">System prompt dihitung 500 token. Ringkasan dibuat ulang oleh LLM setiap kali jendela bergeser, dan biaya panggilan itu tidak masuk grafik.</p>
    </div>
  );
}
