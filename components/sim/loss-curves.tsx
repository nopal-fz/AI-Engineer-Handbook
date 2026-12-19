'use client';

import { useState } from 'react';
import { smooth, type FinetuneData } from '@/lib/finetune';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

const W = 560;
const H = 240;
const PAD = { l: 40, r: 12, t: 12, b: 30 };
const COLORS: Record<string, string> = { low: 'var(--color-sky)', mid: 'var(--color-good)', high: 'var(--color-bad)' };
const NAME: Record<string, string> = { low: 'lr 2e-5', mid: 'lr 2e-4', high: 'lr 2e-3' };

/** Real train and validation loss of three LoRA runs that differ only in learning rate. */
export function LossCurves() {
  const { data, error } = useJson<FinetuneData>('/data/finetune.json');
  const [show, setShow] = useState<'train' | 'val'>('train');
  if (error) return <PendingRecording />;
  if (!data) return <div className="h-[360px] animate-pulse rounded-xl bg-fd-muted" />;
  const runs = ['low', 'mid', 'high'].map((k) => data.runs[k]).filter(Boolean);
  const series = runs.map((r) =>
    show === 'train' ? { tag: r.tag, xs: r.log.step, ys: smooth(r.log.train_loss, 3) } : { tag: r.tag, xs: r.log.val_step, ys: r.log.val_loss },
  );
  const maxX = Math.max(...series.flatMap((s) => s.xs));
  const maxY = Math.min(Math.max(...series.flatMap((s) => s.ys)), 6);
  const X = (x: number) => PAD.l + (x / maxX) * (W - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + (1 - Math.min(y, maxY) / maxY) * (H - PAD.t - PAD.b);
  const acc = (r: (typeof runs)[number]) => r.tuned.filter((p) => p.correct).length / r.tuned.length;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['train', 'Loss training per langkah'],
            ['val', 'Loss validasi per epoch'],
          ] as const
        ).map(([k, t]) => (
          <button key={k} type="button" onClick={() => setShow(k)} className={`rounded-md border px-2.5 py-1 ${show === k ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border'}`}>
            {t}
          </button>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-fd-border bg-fd-background" role="img" aria-label="Kurva loss tiga learning rate">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={Y(maxY * f)} y2={Y(maxY * f)} stroke="var(--color-fd-border)" />
            <text x={PAD.l - 6} y={Y(maxY * f) + 3} textAnchor="end" fontSize="10" fill="var(--color-fd-muted-foreground)">
              {(maxY * f).toFixed(1)}
            </text>
          </g>
        ))}
        <text x={W - PAD.r} y={H - 8} textAnchor="end" fontSize="10" fill="var(--color-fd-muted-foreground)">
          langkah ke-{maxX}
        </text>
        {series.map((s) => (
          <g key={s.tag}>
            <path d={s.xs.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(s.ys[i]).toFixed(1)}`).join('')} fill="none" stroke={COLORS[s.tag]} strokeWidth={2} />
            {show === 'val' && s.xs.map((x, i) => <circle key={i} cx={X(x)} cy={Y(s.ys[i])} r={3} fill={COLORS[s.tag]} />)}
          </g>
        ))}
      </svg>
      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {runs.map((r) => (
          <div key={r.tag} className="rounded-lg border border-fd-border p-2.5">
            <p className="flex items-center gap-1.5 font-medium">
              <span className="inline-block h-2 w-3 rounded-sm" style={{ background: COLORS[r.tag] }} />
              {NAME[r.tag]}
            </p>
            <p className="mt-1 font-mono">
              val loss {r.log.val_loss[0].toFixed(2)} → {r.log.val_loss.at(-1)!.toFixed(2)}
            </p>
            <p className="font-mono text-fd-muted-foreground">
              akurasi golden set {(acc(r) * 100).toFixed(1)}% · {Math.round(r.train_seconds / 60)} menit
            </p>
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        LoRA r={data.lora.r} pada {data.model}, {runs[0]?.train_size} contoh training, {runs[0]?.val_size} contoh validasi, {runs[0]?.epochs} epoch, batch {runs[0]?.batch}, dilatih di {runs[0]?.hardware ?? 'CPU'}. Loss training dihaluskan dengan rata-rata bergerak 3 langkah. Loss di atas {maxY.toFixed(0)} dipotong supaya grafik terbaca.
      </p>
    </div>
  );
}
