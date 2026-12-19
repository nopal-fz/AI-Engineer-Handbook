'use client';

import { useMemo, useState } from 'react';
import { centroid, cosine, isCorrect, psi, type LlmopsData, type ManualLabels } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

type Emb = { queries: { id: string; vec: number[] }[] };
type Seg = 'formal' | 'santai' | 'luar';
const SEGS: { key: Seg; label: string }[] = [
  { key: 'formal', label: 'Formal, ada di pedoman' },
  { key: 'santai', label: 'Bahasa santai, ada di pedoman' },
  { key: 'luar', label: 'Tidak ada di pedoman' },
];
const PRESETS: { name: string; mix: Record<Seg, number> }[] = [
  { name: 'Sama dengan saat evaluasi', mix: { formal: 50, santai: 8, luar: 15 } },
  { name: 'Mahasiswa baru masuk', mix: { formal: 30, santai: 50, luar: 20 } },
  { name: 'Isu kampus di luar pedoman', mix: { formal: 35, santai: 10, luar: 55 } },
];
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function DriftSim() {
  const ops = useJson<LlmopsData>('/data/llmops.json');
  const labels = useJson<ManualLabels>('/data/llmops-labels.json');
  const emb = useJson<Emb>('/data/embeddings.json');
  const [mix, setMix] = useState<Record<Seg, number>>(PRESETS[1].mix);

  const segs = useMemo(() => {
    if (!ops.data || !labels.data || !emb.data) return null;
    const vec = Object.fromEntries(emb.data.queries.map((q) => [q.id, q.vec]));
    const out = {} as Record<Seg, { ids: string[]; acc: number; centroid: number[] }>;
    for (const s of SEGS) {
      const qs = ops.data.questions.filter((q) => (s.key === 'luar' ? !q.answerable : q.answerable && (s.key === 'formal' ? q.style === 'formal' : q.style === 'casual')));
      const scored = qs.filter((q) => labels.data!.labels[q.id]?.v1);
      const acc = scored.filter((q) => isCorrect(labels.data!.labels[q.id].v1, q.answerable)).length / scored.length;
      out[s.key] = { ids: qs.map((q) => q.id), acc, centroid: centroid(qs.map((q) => vec[q.id])) };
    }
    return out;
  }, [ops.data, labels.data, emb.data]);

  if (ops.error || labels.error || emb.error) return <PendingRecording />;
  if (!segs) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const base = PRESETS[0].mix;
  const total = (m: Record<Seg, number>) => SEGS.reduce((s, x) => s + m[x.key], 0);
  const expAcc = (m: Record<Seg, number>) => SEGS.reduce((s, x) => s + (m[x.key] / total(m)) * segs[x.key].acc, 0);
  const center = (m: Record<Seg, number>) => centroid(SEGS.map((x) => segs[x.key].centroid), SEGS.map((x) => m[x.key] || 1e-6));
  const shift = 1 - cosine(center(base), center(mix));
  const p = psi(base, mix);
  const level = p < 0.1 ? ['Stabil', 'text-good'] : p < 0.25 ? ['Perlu dilihat', 'text-fd-primary'] : ['Bergeser besar', 'text-bad'];

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((pr) => (
          <button key={pr.name} type="button" onClick={() => setMix(pr.mix)} className="rounded-md border border-fd-border px-2.5 py-1 text-xs hover:border-fd-primary/60">
            {pr.name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SEGS.map((s) => (
          <label key={s.key} className="block text-xs">
            <span className="flex justify-between gap-2">
              <span className="font-medium">{s.label}</span>
              <span className="font-mono">{pct(mix[s.key] / total(mix))}</span>
            </span>
            <input type="range" min={0} max={100} step={1} value={mix[s.key]} onChange={(e) => setMix({ ...mix, [s.key]: Number(e.target.value) })} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
            <span className="text-[11px] text-fd-muted-foreground">
              akurasi segmen {pct(segs[s.key].acc)} · {segs[s.key].ids.length} pertanyaan
            </span>
          </label>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Akurasi yang diharapkan</p>
          <p className="mt-1 font-mono text-base">{pct(expAcc(mix))}</p>
          <p className="text-fd-muted-foreground">saat evaluasi: {pct(expAcc(base))}</p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">PSI campuran pertanyaan</p>
          <p className={`mt-1 font-mono text-base ${level[1]}`}>{p.toFixed(3)}</p>
          <p className="text-fd-muted-foreground">{level[0]} (di bawah 0,1 stabil, di atas 0,25 besar)</p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Pergeseran pusat embedding</p>
          <p className="mt-1 font-mono text-base">{shift.toFixed(4)}</p>
          <p className="text-fd-muted-foreground">1 minus cosine pusat minggu ini terhadap pusat saat evaluasi</p>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Akurasi per segmen diambil dari label manual jawaban prompt v1. Sistemnya tidak berubah sama sekali; yang berubah hanya campuran pertanyaan yang masuk. Embedding e5 punya kemiripan dasar yang tinggi antar-kalimat, jadi angka pergeseran pusat kecil secara mutlak dan perlu dibandingkan dengan riwayatnya sendiri.
      </p>
    </div>
  );
}
