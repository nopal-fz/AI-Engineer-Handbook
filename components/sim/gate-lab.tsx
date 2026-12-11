'use client';

import { useMemo, useState } from 'react';
import { useJson } from '@/lib/use-json';
import type { Embeddings, Rerank } from '@/lib/handbook-data';

const W = 520;
const H = 220;
const PAD = { l: 40, r: 12, t: 12, b: 32 };
// Threshold slider runs on a log scale: 10^-3 to 10^0.
const toT = (v: number) => (v <= -3 ? 0 : 10 ** v);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function GateLab() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const rr = useJson<Rerank>('/data/rerank.json');
  const [v, setV] = useState(-1.3);
  const t = toT(v);

  const rows = useMemo(() => {
    if (!emb.data || !rr.data) return null;
    return emb.data.queries.map((q) => ({ q, top: Math.max(...rr.data!.scores[q.id]) }));
  }, [emb.data, rr.data]);

  if (emb.error || rr.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!rows) return <div className="h-[360px] animate-pulse rounded-xl bg-fd-muted" />;

  const ans = rows.filter((r) => r.q.answerable);
  const un = rows.filter((r) => !r.q.answerable);
  const at = (th: number) => ({
    kept: ans.filter((r) => r.top >= th).length / ans.length,
    blocked: un.filter((r) => r.top < th).length / un.length,
  });
  const now = at(t);
  const xs = Array.from({ length: 61 }, (_, i) => -3 + i * 0.05);
  const X = (x: number) => PAD.l + ((x + 3) / 3) * (W - PAD.l - PAD.r);
  const Y = (y: number) => PAD.t + (1 - y) * (H - PAD.t - PAD.b);
  const line = (f: (th: number) => number) => xs.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(toT(x))).toFixed(1)}`).join('');
  const wronglyBlocked = ans.filter((r) => r.top < t).slice(0, 4);
  const leaked = un.filter((r) => r.top >= t).slice(0, 4);

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <label className="block text-xs">
        <span className="flex justify-between">
          <span className="font-medium">Ambang skor reranker tertinggi</span>
          <span className="font-mono">{t < 0.001 ? '0' : t.toPrecision(2)}</span>
        </span>
        <input
          type="range"
          min={-3}
          max={0}
          step={0.05}
          value={v}
          onChange={(e) => setV(Number(e.target.value))}
          className="mt-2 w-full accent-[var(--color-fd-primary)]"
        />
        <span className="text-[11px] text-fd-muted-foreground">
          Pertanyaan ditolak kalau skor chunk terbaiknya di bawah ambang. Skala logaritmik.
        </span>
      </label>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-fd-border bg-fd-background" role="img" aria-label="Kurva trade-off ambang penolakan">
          {[0, 0.25, 0.5, 0.75, 1].map((y) => (
            <g key={y}>
              <line x1={PAD.l} x2={W - PAD.r} y1={Y(y)} y2={Y(y)} stroke="var(--color-fd-border)" />
              <text x={PAD.l - 6} y={Y(y) + 3} textAnchor="end" fontSize="10" fill="var(--color-fd-muted-foreground)">
                {y * 100}%
              </text>
            </g>
          ))}
          {[-3, -2, -1, 0].map((x) => (
            <text key={x} x={X(x)} y={H - 12} textAnchor="middle" fontSize="10" fill="var(--color-fd-muted-foreground)">
              {x === -3 ? '0' : `${10 ** x}`}
            </text>
          ))}
          <path d={line((th) => at(th).kept)} fill="none" stroke="var(--color-good)" strokeWidth="2" />
          <path d={line((th) => at(th).blocked)} fill="none" stroke="var(--color-sky)" strokeWidth="2" />
          <line x1={X(v)} x2={X(v)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-fd-primary)" strokeDasharray="4 3" />
        </svg>
        <div className="space-y-2 text-xs">
          <div className="rounded-lg border border-fd-border bg-fd-card p-3">
            <p className="text-good">● Bisa dijawab, diloloskan</p>
            <p className="mt-1 font-mono text-lg font-semibold">{pct(now.kept)}</p>
            <p className="text-fd-muted-foreground">dari {ans.length} pertanyaan</p>
          </div>
          <div className="rounded-lg border border-fd-border bg-fd-card p-3">
            <p className="text-sky">● Tidak ada di pedoman, ditolak</p>
            <p className="mt-1 font-mono text-lg font-semibold">{pct(now.blocked)}</p>
            <p className="text-fd-muted-foreground">dari {un.length} pertanyaan</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <div>
          <p className="font-medium">Ditolak padahal bisa dijawab</p>
          <ul className="mt-1 space-y-1 text-fd-muted-foreground">
            {wronglyBlocked.length ? wronglyBlocked.map((r) => <li key={r.q.id}>{r.q.question} <span className="font-mono">({r.top.toFixed(3)})</span></li>) : <li>tidak ada</li>}
          </ul>
        </div>
        <div>
          <p className="font-medium">Lolos padahal tidak ada di pedoman</p>
          <ul className="mt-1 space-y-1 text-fd-muted-foreground">
            {leaked.length ? leaked.map((r) => <li key={r.q.id}>{r.q.question} <span className="font-mono">({r.top.toFixed(3)})</span></li>) : <li>tidak ada</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
