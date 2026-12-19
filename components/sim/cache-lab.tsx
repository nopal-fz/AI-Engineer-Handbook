'use client';

import { useMemo, useState } from 'react';
import { percentile, replayCache, type LlmopsData } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';

type Emb = { queries: { id: string; question: string; answerable: boolean; gold: string[]; vec: number[] }[] };
type Variants = { queries: { id: string; variants: { kind: string; text: string; vec: number[] }[] }[] };

/** Replays the golden questions plus four true paraphrases through a semantic cache at a chosen threshold. */
export function CacheLab() {
  const emb = useJson<Emb>('/data/embeddings.json');
  const qv = useJson<Variants>('/data/query-variants.json');
  const ops = useJson<LlmopsData>('/data/llmops.json');
  const [t, setT] = useState(0.92);

  const stream = useMemo(() => {
    if (!emb.data || !qv.data) return null;
    const byId = Object.fromEntries(emb.data.queries.map((q) => [q.id, q]));
    const extra = qv.data.queries.flatMap((x) =>
      x.variants.filter((v) => v.kind === 'rewrite').map((v) => ({ id: `${x.id}-rw`, question: v.text, answerable: true, gold: byId[x.id].gold, vec: v.vec })),
    );
    return [...emb.data.queries, ...extra];
  }, [emb.data, qv.data]);

  if (emb.error || qv.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!stream) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const r = replayCache(stream, t);
  // Pipeline latency comes from the LLMOps recording; without it the widget still replays the cache.
  const gen = ops.data ? percentile(Object.values(ops.data.runs.v1).map((x) => x.spans.reduce((s, y) => s + y.ms, 0)), 50) : null;
  const sweep = [0.86, 0.88, 0.9, 0.92, 0.94, 0.96].map((th) => ({ th, ...replayCache(stream, th) }));

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <label className="block text-xs">
        <span className="flex justify-between">
          <span className="font-medium">Ambang cosine untuk cache hit</span>
          <span className="font-mono">{t.toFixed(3)}</span>
        </span>
        <input type="range" min={0.85} max={0.99} step={0.005} value={t} onChange={(e) => setT(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
      </label>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Cache hit</p>
          <p className="mt-1 font-mono text-base">
            {r.hits} dari {stream.length}
          </p>
          <p className="text-fd-muted-foreground">
            {gen === null ? 'retrieval dan generate dilewati untuk pertanyaan ini' : `sekitar ${((r.hits * gen) / 1000).toFixed(0)} detik pipeline dihemat (p50 ${(gen / 1000).toFixed(1)} s per permintaan)`}
          </p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Hit yang benar</p>
          <p className="mt-1 font-mono text-base text-good">{r.hits - r.wrong}</p>
          <p className="text-fd-muted-foreground">jawaban yang disimpan memang menjawab pertanyaan baru</p>
        </div>
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">Hit yang salah</p>
          <p className="mt-1 font-mono text-base text-bad">{r.wrong}</p>
          <p className="text-fd-muted-foreground">pengguna menerima jawaban untuk pertanyaan lain</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr className="border-b border-fd-border text-left">
              <th className="p-2 font-medium">Ambang</th>
              {sweep.map((s) => (
                <th key={s.th} className="p-2 font-mono font-medium">
                  {s.th.toFixed(2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-2">Hit benar / salah</td>
              {sweep.map((s) => (
                <td key={s.th} className="p-2 font-mono">
                  <span className="text-good">{s.hits - s.wrong}</span> / <span className="text-bad">{s.wrong}</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <ul className="max-h-72 space-y-1.5 overflow-y-auto">
        {r.pairs.map((p) => (
          <li key={p.query} className={`rounded-lg border p-2.5 text-xs ${p.ok ? 'border-good/50' : 'border-bad/50'}`}>
            <p>
              <span className="font-mono text-fd-muted-foreground">baru</span> {stream[p.query].question}
            </p>
            <p>
              <span className="font-mono text-fd-muted-foreground">cache</span> {stream[p.matched].question}
            </p>
            <p className="mt-0.5 font-mono text-[10.5px] text-fd-muted-foreground">
              cosine {p.sim.toFixed(3)} · {p.ok ? 'jawaban bisa dipakai ulang' : 'jawaban berbeda'}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Aliran pertanyaan: 73 pertanyaan golden set berurutan, lalu 4 parafrase yang ditulis ulang dari pertanyaan santai. Embedding multilingual-e5-small. Hit dianggap benar kalau kedua pertanyaan merujuk ke bagian pedoman yang sama, atau keduanya memang tidak ada di pedoman.
      </p>
    </div>
  );
}
