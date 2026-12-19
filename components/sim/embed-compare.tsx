'use client';

import type { FinetuneData } from '@/lib/finetune';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

export function EmbedCompare() {
  const { data, error } = useJson<FinetuneData>('/data/finetune.json');
  if (error) return <PendingRecording />;
  if (!data) return <div className="h-[300px] animate-pulse rounded-xl bg-fd-muted" />;
  const { before, after } = data.embed;
  const q = Object.fromEntries(data.golden.map((g) => [g.id, g]));
  const rate = (xs: boolean[]) => `${((xs.filter(Boolean).length / xs.length) * 100).toFixed(1)}%`;
  const changed = before.map((b, i) => ({ b, a: after[i] })).filter((x) => x.b.hit1 !== x.a.hit1);
  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        {(
          [
            ['Sebelum fine-tuning', before],
            ['Sesudah fine-tuning', after],
          ] as const
        ).map(([t, xs]) => (
          <div key={t} className="rounded-lg border border-fd-border p-2.5">
            <p className="font-medium">{t}</p>
            <p className="mt-1 font-mono text-base">hit@1 {rate(xs.map((x) => x.hit1))}</p>
            <p className="font-mono text-fd-muted-foreground">hit@3 {rate(xs.map((x) => x.hit3))}</p>
          </div>
        ))}
      </div>
      <ul className="max-h-72 space-y-1.5 overflow-y-auto">
        {changed.map(({ b, a }) => (
          <li key={b.id} className={`rounded-lg border p-2.5 text-xs ${a.hit1 ? 'border-good/50' : 'border-bad/50'}`}>
            <p className="font-medium">
              <span className="font-mono text-fd-muted-foreground">{b.id}</span> {q[b.id].question}
            </p>
            <p className="text-fd-muted-foreground">
              sebelum: {b.top1} → sesudah: {a.top1}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        {data.embedder}, {data.embed.pairs} pasangan (pertanyaan, chunk) dari data training, {data.embed.epochs} epoch dengan in-batch negatives, {data.embed.train_seconds.toFixed(0)} detik di CPU. Dinilai di 58 pertanyaan golden set yang ada jawabannya: hit kalau bagian chunk teratas sama dengan bagian yang benar.
      </p>
    </div>
  );
}
