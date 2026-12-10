'use client';

import { useState } from 'react';
import { cosine, dot, l2, norm, normalize } from '@/lib/vector';

const S = 280;
const C = S / 2;
const UNIT = 32;

function Arrow({ v, color, label }: { v: number[]; color: string; label: string }) {
  const x = C + v[0] * UNIT;
  const y = C - v[1] * UNIT;
  const angle = Math.atan2(-(y - C), x - C);
  const head = 8;
  const p1 = [x - head * Math.cos(angle - 0.4), y + head * Math.sin(angle - 0.4)];
  const p2 = [x - head * Math.cos(angle + 0.4), y + head * Math.sin(angle + 0.4)];
  return (
    <g>
      <line x1={C} y1={C} x2={x} y2={y} stroke={color} strokeWidth={2.2} />
      <polygon points={`${x},${y} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`} fill={color} />
      <text x={x + 6} y={y - 6} fontSize="12" fontWeight="600" fill={color}>
        {label}
      </text>
    </g>
  );
}

function NumberPair({ label, v, set }: { label: string; v: number[]; set: (v: number[]) => void }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-4 font-semibold">{label}</span>
      {[0, 1].map((i) => (
        <input
          key={i}
          type="number"
          step={0.5}
          min={-4}
          max={4}
          value={v[i]}
          aria-label={`${label} komponen ${i + 1}`}
          onChange={(e) => {
            const next = [...v];
            next[i] = Math.max(-4, Math.min(4, Number(e.target.value)));
            set(next);
          }}
          className="w-20 rounded-md border border-fd-border bg-fd-background px-2 py-1 font-mono text-sm"
        />
      ))}
    </div>
  );
}

export function SimilarityCalc() {
  const [a, setA] = useState([3, 1]);
  const [b, setB] = useState([1, 2]);
  const [unit, setUnit] = useState(false);
  const va = unit ? normalize(a) : a;
  const vb = unit ? normalize(b) : b;

  const rows = [
    { label: 'Dot product', value: dot(va, vb), note: 'Ikut membesar kalau vektornya makin panjang.' },
    { label: 'Cosine similarity', value: cosine(va, vb), note: 'Hanya melihat arah, dari -1 sampai 1.' },
    { label: 'Jarak L2', value: l2(va, vb), note: 'Makin kecil makin mirip.' },
  ];

  return (
    <div className="not-prose grid gap-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:grid-cols-[280px_1fr] md:p-5">
      <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[280px] rounded-lg border border-fd-border bg-fd-background">
        {[-4, -3, -2, -1, 1, 2, 3, 4].map((t) => (
          <g key={t}>
            <line x1={C + t * UNIT} x2={C + t * UNIT} y1={0} y2={S} stroke="var(--color-fd-border)" />
            <line y1={C + t * UNIT} y2={C + t * UNIT} x1={0} x2={S} stroke="var(--color-fd-border)" />
          </g>
        ))}
        <line x1={C} x2={C} y1={0} y2={S} stroke="var(--color-fd-muted-foreground)" strokeOpacity={0.6} />
        <line y1={C} y2={C} x1={0} x2={S} stroke="var(--color-fd-muted-foreground)" strokeOpacity={0.6} />
        {unit && <circle cx={C} cy={C} r={UNIT} fill="none" stroke="var(--color-fd-muted-foreground)" strokeDasharray="3 3" />}
        <Arrow v={va} color="var(--color-fd-primary)" label="A" />
        <Arrow v={vb} color="var(--color-sky)" label="B" />
      </svg>

      <div className="space-y-3">
        <NumberPair label="A" v={a} set={setA} />
        <NumberPair label="B" v={b} set={setB} />
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setB([b[0] * 2, b[1] * 2].map((x) => Math.max(-4, Math.min(4, x))))}
            className="rounded-md border border-fd-border px-2.5 py-1 hover:border-fd-primary/60"
          >
            Panjangkan B ×2
          </button>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={unit}
              onChange={(e) => setUnit(e.target.checked)}
              className="size-4 accent-[var(--color-fd-primary)]"
            />
            Normalisasi (panjang jadi 1)
          </label>
        </div>
        <table className="w-full text-left text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-fd-border/60">
                <td className="py-1.5 pr-3">{r.label}</td>
                <td className="py-1.5 pr-3 font-mono">{r.value.toFixed(3)}</td>
                <td className="py-1.5 text-xs text-fd-muted-foreground">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-fd-muted-foreground">
          Panjang A = {norm(va).toFixed(2)}, panjang B = {norm(vb).toFixed(2)}. Tekan &ldquo;Panjangkan B&rdquo;: cosine
          tidak berubah, dot product dan L2 berubah. Setelah dinormalisasi, dot product sama persis dengan cosine.
        </p>
      </div>
    </div>
  );
}
