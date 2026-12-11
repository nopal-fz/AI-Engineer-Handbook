'use client';

import { useState } from 'react';

type Field = { key: string; label: string; unit: string; min: number; max: number; step: number };

const COST_FIELDS: Field[] = [
  { key: 'perDay', label: 'Pertanyaan per hari', unit: '', min: 10, max: 100000, step: 10 },
  { key: 'chunks', label: 'Chunk di prompt', unit: '', min: 1, max: 20, step: 1 },
  { key: 'chunkTokens', label: 'Token per chunk', unit: 'token', min: 50, max: 2000, step: 50 },
  { key: 'overhead', label: 'Instruksi + pertanyaan', unit: 'token', min: 50, max: 2000, step: 50 },
  { key: 'outTokens', label: 'Panjang jawaban', unit: 'token', min: 20, max: 1500, step: 10 },
  { key: 'priceIn', label: 'Harga input per 1 juta token', unit: 'USD', min: 0, max: 20, step: 0.05 },
  { key: 'priceOut', label: 'Harga output per 1 juta token', unit: 'USD', min: 0, max: 60, step: 0.05 },
  { key: 'cacheHit', label: 'Pertanyaan yang kena cache', unit: '%', min: 0, max: 90, step: 5 },
];

const LATENCY_FIELDS: Field[] = [
  { key: 'embedMs', label: 'Embedding pertanyaan', unit: 'ms', min: 0, max: 500, step: 5 },
  { key: 'searchMs', label: 'Pencarian index', unit: 'ms', min: 0, max: 500, step: 5 },
  { key: 'rerankMs', label: 'Reranking', unit: 'ms', min: 0, max: 2000, step: 10 },
  { key: 'ttftMs', label: 'Waktu sampai token pertama', unit: 'ms', min: 50, max: 5000, step: 50 },
  { key: 'tps', label: 'Kecepatan generate', unit: 'token/detik', min: 5, max: 500, step: 5 },
];

const START: Record<string, number> = {
  perDay: 1000,
  chunks: 3,
  chunkTokens: 450,
  overhead: 200,
  outTokens: 150,
  priceIn: 0.2,
  priceOut: 0.8,
  cacheHit: 0,
  embedMs: 20,
  searchMs: 10,
  rerankMs: 150,
  ttftMs: 400,
  tps: 60,
};

const usd = (x: number) => (x < 1 ? `$${x.toFixed(3)}` : `$${x.toLocaleString('en-US', { maximumFractionDigits: 2 })}`);

function NumberRow({ f, value, set }: { f: Field; value: number; set: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[minmax(0,1fr)_110px] items-center gap-2 text-xs">
      <span>
        {f.label}
        {f.unit && <span className="text-fd-muted-foreground"> ({f.unit})</span>}
      </span>
      <input
        type="number"
        min={f.min}
        max={f.max}
        step={f.step}
        value={value}
        onChange={(e) => set(Math.min(f.max, Math.max(f.min, Number(e.target.value))))}
        className="rounded-md border border-fd-border bg-fd-background px-2 py-1 text-right font-mono text-sm"
      />
    </label>
  );
}

export function CostCalculator() {
  const [v, setV] = useState(START);
  const set = (k: string) => (x: number) => setV((s) => ({ ...s, [k]: x }));

  const inTokens = v.chunks * v.chunkTokens + v.overhead;
  const llmCalls = v.perDay * (1 - v.cacheHit / 100);
  const perCall = (inTokens * v.priceIn + v.outTokens * v.priceOut) / 1e6;
  const perDay = llmCalls * perCall;
  const ctxShare = (v.chunks * v.chunkTokens * v.priceIn) / 1e6 / Math.max(perCall, 1e-12);
  const genMs = (v.outTokens / v.tps) * 1000;
  const firstToken = v.embedMs + v.searchMs + v.rerankMs + v.ttftMs;
  const total = firstToken + genMs;

  const parts = [
    { label: 'Embedding', ms: v.embedMs, color: 'var(--color-sky)' },
    { label: 'Pencarian', ms: v.searchMs, color: 'var(--color-good)' },
    { label: 'Rerank', ms: v.rerankMs, color: 'var(--color-bad)' },
    { label: 'Token pertama', ms: v.ttftMs, color: 'var(--color-fd-muted-foreground)' },
    { label: 'Generate', ms: genMs, color: 'var(--color-fd-primary)' },
  ];

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold">Biaya</p>
          {COST_FIELDS.map((f) => (
            <NumberRow key={f.key} f={f} value={v[f.key]} set={set(f.key)} />
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold">Latensi per pertanyaan</p>
          {LATENCY_FIELDS.map((f) => (
            <NumberRow key={f.key} f={f} value={v[f.key]} set={set(f.key)} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
          <p className="text-[11px] text-fd-muted-foreground">Token input per pertanyaan</p>
          <p className="font-mono text-lg font-semibold">{inTokens.toLocaleString('id-ID')}</p>
        </div>
        <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
          <p className="text-[11px] text-fd-muted-foreground">Biaya per hari</p>
          <p className="font-mono text-lg font-semibold">{usd(perDay)}</p>
        </div>
        <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
          <p className="text-[11px] text-fd-muted-foreground">Biaya per 30 hari</p>
          <p className="font-mono text-lg font-semibold">{usd(perDay * 30)}</p>
        </div>
        <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
          <p className="text-[11px] text-fd-muted-foreground">Bagian biaya dari chunk</p>
          <p className="font-mono text-lg font-semibold">{(ctxShare * 100).toFixed(0)}%</p>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs">
          <span className="font-medium">Sampai token pertama: {Math.round(firstToken)} ms</span>
          <span className="text-fd-muted-foreground">Jawaban selesai: {(total / 1000).toFixed(2)} detik</span>
        </div>
        <div className="mt-2 flex h-6 w-full overflow-hidden rounded-md" role="img" aria-label="Komposisi latensi">
          {parts.map((p) => (
            <div key={p.label} title={`${p.label}: ${Math.round(p.ms)} ms`} style={{ width: `${(p.ms / total) * 100}%`, background: p.color }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fd-muted-foreground">
          {parts.map((p) => (
            <span key={p.label}>
              <span className="mr-1 inline-block size-2 rounded-sm" style={{ background: p.color }} />
              {p.label} {Math.round(p.ms)} ms
            </span>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-fd-muted-foreground">
        Semua angka bawaan hanya contoh untuk memulai, bukan harga atau kecepatan provider tertentu. Isi dengan angka dari
        provider dan pengukuranmu sendiri. Biaya embedding dan server tidak dihitung di sini.
      </p>
    </div>
  );
}
