'use client';

import { useMemo, useState } from 'react';
import { isCorrect, percentile, type LlmopsData, type ManualLabels } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

const COLORS: Record<string, string> = { retrieve: 'var(--color-sky)', rerank: 'var(--color-good)', generate: 'var(--color-fd-primary)' };
const sec = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms.toFixed(ms < 10 ? 1 : 0)} ms`);
type Filter = 'semua' | 'salah' | 'menolak' | 'lambat';

export function TraceDashboard() {
  const { data, error } = useJson<LlmopsData>('/data/llmops.json');
  const labels = useJson<ManualLabels>('/data/llmops-labels.json');
  const [filter, setFilter] = useState<Filter>('semua');
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!data || !labels.data) return null;
    const run = data.runs.v1;
    return data.questions.map((q) => {
      const r = run[q.id];
      const total = r.spans.reduce((s, x) => s + x.ms, 0);
      const label = labels.data!.labels[q.id]?.v1;
      return { q, r, total, label, ok: label ? isCorrect(label, q.answerable) : null };
    });
  }, [data, labels.data]);

  if (error || labels.error) return <PendingRecording />;
  if (!rows || !data) return <div className="h-[480px] animate-pulse rounded-xl bg-fd-muted" />;

  const p95 = percentile(rows.map((x) => x.total), 95);
  const shown = rows.filter((x) =>
    filter === 'salah' ? x.ok === false : filter === 'menolak' ? x.r.answer.includes('Tidak ditemukan') : filter === 'lambat' ? x.total >= p95 : true,
  );
  const maxTotal = Math.max(...rows.map((x) => x.total));
  const names = ['retrieve', 'rerank', 'generate'];
  const stats = names.map((n) => {
    const v = rows.map((x) => x.r.spans.find((s) => s.name === n)!.ms);
    return { n, p50: percentile(v, 50), p95: percentile(v, 95) };
  });
  const ttft = rows.map((x) => x.r.spans.find((s) => s.name === 'generate')!.ttft_ms ?? 0);

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.n} className="rounded-lg border border-fd-border p-2.5">
            <p className="flex items-center gap-1.5 font-medium">
              <span className="inline-block h-2 w-3 rounded-sm" style={{ background: COLORS[s.n] }} />
              {s.n}
            </p>
            <p className="mt-1 font-mono">p50 {sec(s.p50)}</p>
            <p className="font-mono text-fd-muted-foreground">p95 {sec(s.p95)}</p>
          </div>
        ))}
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Token pertama</p>
          <p className="mt-1 font-mono">p50 {sec(percentile(ttft, 50))}</p>
          <p className="font-mono text-fd-muted-foreground">p95 {sec(percentile(ttft, 95))}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter trace">
        {(
          [
            ['semua', `Semua (${rows.length})`],
            ['salah', `Hasil salah (${rows.filter((x) => x.ok === false).length})`],
            ['menolak', `Menolak (${rows.filter((x) => x.r.answer.includes('Tidak ditemukan')).length})`],
            ['lambat', `Paling lambat 5%`],
          ] as [Filter, string][]
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={filter === k}
            onClick={() => setFilter(k)}
            className={`rounded-md border px-2.5 py-1 text-xs ${filter === k ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border hover:border-fd-primary/60'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <ul className="max-h-[440px] space-y-1 overflow-y-auto pr-1">
        {shown.map(({ q, r, total, ok }) => (
          <li key={q.id} className="rounded-lg border border-fd-border/70">
            <button type="button" onClick={() => setOpen(open === q.id ? null : q.id)} className="grid w-full grid-cols-[3rem_minmax(0,1fr)_4.5rem] items-center gap-2 p-2 text-left text-xs sm:grid-cols-[3rem_minmax(0,1.3fr)_minmax(0,1fr)_4.5rem]" aria-expanded={open === q.id}>
              <span className="font-mono text-fd-muted-foreground">{q.id}</span>
              <span className="truncate">
                {ok === false && <span className="mr-1 text-bad">●</span>}
                {q.question}
              </span>
              <span className="hidden h-3 overflow-hidden rounded bg-fd-muted sm:flex" aria-hidden>
                {r.spans.map((s) => (
                  <span key={s.name} style={{ width: `${(s.ms / maxTotal) * 100}%`, background: COLORS[s.name] }} />
                ))}
              </span>
              <span className="text-right font-mono">{sec(total)}</span>
            </button>
            {open === q.id && (
              <div className="space-y-2 border-t border-fd-border/70 p-3 text-xs">
                {r.spans.map((s) => (
                  <div key={s.name} className="grid grid-cols-[5rem_minmax(0,1fr)_4.5rem] items-center gap-2">
                    <span className="font-mono">{s.name}</span>
                    <span className="h-2.5 rounded bg-fd-muted">
                      <span className="block h-2.5 rounded" style={{ width: `${Math.max((s.ms / total) * 100, 0.6)}%`, background: COLORS[s.name] }} />
                    </span>
                    <span className="text-right font-mono">{sec(s.ms)}</span>
                    {(s.detail || s.tokens_in) && (
                      <span className="col-span-3 text-fd-muted-foreground">
                        {s.detail ?? `${s.tokens_in} token masuk, ${s.tokens_out} token keluar, token pertama setelah ${sec(s.ttft_ms ?? 0)}`}
                      </span>
                    )}
                  </div>
                ))}
                <p className="font-medium">Jawaban</p>
                <pre className="whitespace-pre-wrap break-words font-mono text-[11.5px]">{r.answer}</pre>
                <p className="text-fd-muted-foreground">
                  Chunk: {r.context_ids.join(', ')} · penilai: {r.judge.label}
                  {labels.data!.labels[q.id]?.v1 ? ` · label manual: ${labels.data!.labels[q.id].v1}` : ''}
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Trace asli dari {data.generator} dengan prompt v1, direkam di {data.hardware}. Angka mutlaknya jauh lebih lambat dari server GPU; yang berguna adalah proporsi antar-langkah. Klik baris untuk membuka trace.
      </p>
    </div>
  );
}
