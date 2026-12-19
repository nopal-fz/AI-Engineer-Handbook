'use client';

import { useState } from 'react';
import { dpoLoss } from '@/lib/finetune';

function Num({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between">
        <span className="font-medium">{label}</span>
        <span className="font-mono">{value.toFixed(1)}</span>
      </span>
      <input type="range" min={-30} max={-1} step={0.5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
    </label>
  );
}

export function DpoCalc() {
  const [pc, setPc] = useState(-12);
  const [pr, setPr] = useState(-15);
  const [rc, setRc] = useState(-14);
  const [rr, setRr] = useState(-14);
  const [beta, setBeta] = useState(0.1);
  const d = dpoLoss(pc, pr, rc, rr, beta);
  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <p className="text-xs text-fd-muted-foreground">
        Angka adalah total log-probabilitas jawaban (makin mendekati nol, makin mungkin model menulisnya). Contoh pasangan: pertanyaan &quot;Berapa masa studi maksimal S-1?&quot;, jawaban dipilih &quot;14 semester [1]&quot;, jawaban ditolak &quot;4 tahun&quot;.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Num label="Model dilatih: jawaban dipilih" value={pc} onChange={setPc} />
        <Num label="Model dilatih: jawaban ditolak" value={pr} onChange={setPr} />
        <Num label="Model referensi: jawaban dipilih" value={rc} onChange={setRc} />
        <Num label="Model referensi: jawaban ditolak" value={rr} onChange={setRr} />
      </div>
      <label className="block text-xs">
        <span className="flex justify-between">
          <span className="font-medium">beta</span>
          <span className="font-mono">{beta.toFixed(2)}</span>
        </span>
        <input type="range" min={0.01} max={1} step={0.01} value={beta} onChange={(e) => setBeta(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
      </label>
      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Margin</p>
          <p className="mt-1 font-mono text-base">{d.margin.toFixed(3)}</p>
          <p className="text-fd-muted-foreground">beta × (kenaikan jawaban dipilih minus kenaikan jawaban ditolak)</p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Loss DPO</p>
          <p className="mt-1 font-mono text-base">{d.loss.toFixed(3)}</p>
          <p className="text-fd-muted-foreground">0,693 (log 2) saat model belum berubah dari referensi</p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Peluang jawaban dipilih menang</p>
          <p className="mt-1 font-mono text-base">{(d.prefChosen * 100).toFixed(1)}%</p>
          <p className="text-fd-muted-foreground">sigmoid dari margin</p>
        </div>
      </div>
    </div>
  );
}
