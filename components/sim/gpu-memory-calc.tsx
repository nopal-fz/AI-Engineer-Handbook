'use client';

import { useState } from 'react';
import { activationMemory, gb, loraParams, MODELS, TARGETS, trainingMemory, type Method, type Target } from '@/lib/finetune';

const METHODS: { key: Method; label: string }[] = [
  { key: 'full', label: 'Full fine-tuning' },
  { key: 'lora', label: 'LoRA' },
  { key: 'qlora', label: 'QLoRA' },
];
const GPUS = [
  { name: 'T4 (Colab gratis)', gb: 15 },
  { name: 'RTX 4090', gb: 24 },
  { name: 'A100 40 GB', gb: 40 },
  { name: 'A100 80 GB', gb: 80 },
];

function Bar({ parts, max }: { parts: { v: number; color: string; label: string }[]; max: number }) {
  return (
    <div className="flex h-4 overflow-hidden rounded bg-fd-muted" role="img" aria-label={parts.map((p) => `${p.label} ${gb(p.v).toFixed(1)} GB`).join(', ')}>
      {parts.map((p) => (
        <span key={p.label} style={{ width: `${Math.min((p.v / max) * 100, 100)}%`, background: p.color }} />
      ))}
    </div>
  );
}

/** Rough training memory per method, with the LoRA parameter count for the chosen rank and target layers. */
export function GpuMemoryCalc({ showLora = true }: { showLora?: boolean }) {
  const [mi, setMi] = useState(2);
  const [r, setR] = useState(16);
  const [targets, setTargets] = useState<Target[]>(['q_proj', 'k_proj', 'v_proj', 'o_proj']);
  const [seq, setSeq] = useState(1024);
  const [batch, setBatch] = useState(4);
  const [ckpt, setCkpt] = useState(true);
  const m = MODELS[mi];
  const trainable = loraParams(m, r, targets);
  const act = activationMemory(m, seq, batch, ckpt);
  const rows = METHODS.map((x) => ({ ...x, mem: trainingMemory(m.params, x.key === 'full' ? m.params : trainable, x.key) }));
  const max = Math.max(...rows.map((x) => x.mem.total + act));

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs">
          <span className="font-medium">Model</span>
          <select value={mi} onChange={(e) => setMi(Number(e.target.value))} className="mt-1 block w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm">
            {MODELS.map((x, i) => (
              <option key={x.name} value={i}>
                {x.name} · {(x.params / 1e9).toFixed(2)} miliar parameter
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">LoRA rank (r)</span>
            <span className="font-mono">{r}</span>
          </span>
          <input type="range" min={1} max={128} step={1} value={r} onChange={(e) => setR(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-fd-primary)]" />
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Panjang sekuens (token)</span>
            <span className="font-mono">{seq}</span>
          </span>
          <input type="range" min={128} max={4096} step={128} value={seq} onChange={(e) => setSeq(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-fd-primary)]" />
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Batch per GPU</span>
            <span className="font-mono">{batch}</span>
          </span>
          <input type="range" min={1} max={32} step={1} value={batch} onChange={(e) => setBatch(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-fd-primary)]" />
        </label>
      </div>
      {showLora && (
        <fieldset className="text-xs">
          <legend className="font-medium">Layer yang diberi LoRA</legend>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {TARGETS.map((t) => (
              <label key={t} className={`cursor-pointer rounded-md border px-2 py-1 font-mono ${targets.includes(t) ? 'border-fd-primary bg-amber-soft' : 'border-fd-border'}`}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={targets.includes(t)}
                  onChange={() => setTargets(targets.includes(t) ? targets.filter((x) => x !== t) : [...targets, t])}
                />
                {t}
              </label>
            ))}
          </div>
          <p className="mt-2">
            Parameter yang dilatih: <span className="font-mono">{trainable.toLocaleString('id-ID')}</span> ({((trainable / m.params) * 100).toFixed(3)}% dari model)
          </p>
        </fieldset>
      )}
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={ckpt} onChange={(e) => setCkpt(e.target.checked)} className="accent-[var(--color-fd-primary)]" />
        Gradient checkpointing (aktivasi dihitung ulang saat backward)
      </label>

      <div className="space-y-3">
        {rows.map((x) => {
          const total = x.mem.total + act;
          return (
            <div key={x.key} className="text-xs">
              <p className="mb-1 flex justify-between">
                <span className="font-medium">{x.label}</span>
                <span className="font-mono">{gb(total).toFixed(1)} GB</span>
              </p>
              <Bar
                max={max}
                parts={[
                  { v: x.mem.weights, color: 'var(--color-sky)', label: 'bobot' },
                  { v: x.mem.trainState, color: 'var(--color-fd-primary)', label: 'gradien dan optimizer' },
                  { v: act, color: 'var(--color-good)', label: 'aktivasi' },
                ]}
              />
              <p className="mt-1 text-fd-muted-foreground">
                Muat di: {GPUS.filter((g) => gb(total) <= g.gb * 0.9).map((g) => g.name).join(', ') || 'tidak ada GPU tunggal di daftar'}
              </p>
            </div>
          );
        })}
      </div>
      <p className="flex flex-wrap gap-3 text-[11px] text-fd-muted-foreground">
        <span><span className="mr-1 inline-block h-2 w-3 rounded-sm bg-sky" />bobot</span>
        <span><span className="mr-1 inline-block h-2 w-3 rounded-sm bg-fd-primary" />gradien dan state optimizer</span>
        <span><span className="mr-1 inline-block h-2 w-3 rounded-sm bg-good" />aktivasi</span>
      </p>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Perkiraan kasar: bf16 dengan AdamW, aktivasi dari rumus Korthikanti dkk. (2022), tanpa memori CUDA dan fragmentasi. Angka nyata bisa beda 10 sampai 30%. &quot;Muat&quot; berarti di bawah 90% kapasitas GPU.
      </p>
    </div>
  );
}
