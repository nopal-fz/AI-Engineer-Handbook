'use client';

import { useMemo, useState } from 'react';
import { bm25Scores, buildBm25 } from '@/lib/bm25';
import { mmr, rankMetrics, rankOf, rrfScores } from '@/lib/fusion';
import { cosine } from '@/lib/vector';
import { useJson } from '@/lib/use-json';
import { shortSection, type Corpus, type Embeddings, type Rerank } from '@/lib/handbook-data';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

type Strategy = 'hybrid' | 'rerankTopN' | 'rerankAll' | 'fused';
const LABEL: Record<Strategy, string> = {
  hybrid: 'Hybrid (dense + BM25, RRF)',
  rerankTopN: 'Rerank kandidat hybrid',
  rerankAll: 'Rerank semua chunk',
  fused: 'RRF(hybrid, rerank)',
};

export function RerankLab() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const corpus = useJson<Corpus>('/data/corpus.json');
  const rr = useJson<Rerank>('/data/rerank.json');
  const [qid, setQid] = useState('a52');
  const [topN, setTopN] = useState(10);

  const index = useMemo(() => (corpus.data ? buildBm25(corpus.data.chunks.map((c) => c.text)) : null), [corpus.data]);

  const all = useMemo(() => {
    if (!emb.data || !rr.data || !index) return null;
    const n = emb.data.chunks.length;
    return emb.data.queries.map((q) => {
      const hybrid = rankOf(rrfScores([rankOf(emb.data!.chunks.map((c) => cosine(q.vec, c.vec))), rankOf(bm25Scores(index, q.question))], n, 60));
      const ce = rr.data!.scores[q.id];
      const rerankAll = rankOf(ce);
      return { q, hybrid, ce, rerankAll };
    });
  }, [emb.data, rr.data, index]);

  const build = (row: NonNullable<typeof all>[number], s: Strategy): number[] => {
    const n = row.hybrid.length;
    if (s === 'hybrid') return row.hybrid;
    if (s === 'rerankAll') return row.rerankAll;
    if (s === 'fused') return rankOf(rrfScores([row.hybrid, row.rerankAll], n, 60));
    const head = row.hybrid.slice(0, topN).sort((a, b) => row.ce[b] - row.ce[a]);
    return [...head, ...row.hybrid.slice(topN)];
  };

  const metrics = useMemo(() => {
    if (!all || !emb.data) return null;
    const ans = all.filter((r) => r.q.answerable);
    const rel = ans.map(
      (r) => new Set(emb.data!.chunks.map((c, i) => (r.q.gold.includes(c.section) ? i : -1)).filter((i) => i >= 0)),
    );
    const out = {} as Record<Strategy, ReturnType<typeof rankMetrics>>;
    for (const s of Object.keys(LABEL) as Strategy[]) out[s] = rankMetrics(ans.map((r) => build(r, s)), rel);
    return { out, n: ans.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, emb.data, topN]);

  if (emb.error || corpus.error || rr.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!all || !metrics || !emb.data) return <div className="h-[480px] animate-pulse rounded-xl bg-fd-muted" />;

  const row = all.find((r) => r.q.id === qid) ?? all[0];
  const chunks = emb.data.chunks;
  const isGold = (i: number) => row.q.gold.includes(chunks[i].section);
  const answerable = all.filter((r) => r.q.answerable);

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="block">
          <span className="text-xs font-medium">Pertanyaan</span>
          <select
            value={row.q.id}
            onChange={(e) => setQid(e.target.value)}
            className="mt-1 w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
          >
            {answerable.map((r) => (
              <option key={r.q.id} value={r.q.id}>
                {r.q.question}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Kandidat yang di-rerank</span>
            <span className="font-mono">{topN}</span>
          </span>
          <input
            type="range"
            min={2}
            max={30}
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--color-fd-primary)]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(LABEL) as Strategy[]).map((s) => {
          const ranking = build(row, s);
          const pos = ranking.findIndex(isGold) + 1;
          return (
            <div key={s} className="rounded-lg border border-fd-border bg-fd-background p-2.5">
              <p className="text-xs font-semibold leading-snug">{LABEL[s]}</p>
              <p className={`mt-0.5 font-mono text-[11px] ${pos === 1 ? 'text-good' : 'text-bad'}`}>jawaban #{pos}</p>
              <ol className="mt-2 space-y-1">
                {ranking.slice(0, 5).map((i, p) => (
                  <li
                    key={i}
                    className={`truncate rounded px-1.5 py-1 text-[11px] ${isGold(i) ? 'bg-good/15 font-medium' : 'bg-fd-muted/60'}`}
                    title={`${chunks[i].section} · rerank ${row.ce[i].toFixed(2)}`}
                  >
                    {p + 1}. {shortSection(chunks[i].section)}
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <caption className="mb-2 text-left text-[11px] text-fd-muted-foreground">
            Semua {metrics.n} pertanyaan yang bisa dijawab · reranker {rr.data!.model}
          </caption>
          <thead className="text-fd-muted-foreground">
            <tr className="border-b border-fd-border">
              <th className="py-1.5 pr-3 font-medium">Strategi</th>
              <th className="py-1.5 pr-3 font-medium">hit@1</th>
              <th className="py-1.5 pr-3 font-medium">hit@3</th>
              <th className="py-1.5 font-medium">MRR@10</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {(Object.keys(LABEL) as Strategy[]).map((s) => (
              <tr key={s} className="border-b border-fd-border/60">
                <td className="py-1.5 pr-3 font-sans">
                  {LABEL[s]}
                  {s === 'rerankTopN' && <span className="text-fd-muted-foreground"> (top {topN})</span>}
                </td>
                <td className="py-1.5 pr-3">{pct(metrics.out[s].hit1)}</td>
                <td className="py-1.5 pr-3">{pct(metrics.out[s].hit3)}</td>
                <td className="py-1.5">{metrics.out[s].mrr.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MmrDemo() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const [qid, setQid] = useState('a09');
  const [lambda, setLambda] = useState(1);
  if (!emb.data) return <div className="h-[320px] animate-pulse rounded-xl bg-fd-muted" />;

  const chunks = emb.data.chunks;
  const answerable = emb.data.queries.filter((q) => q.answerable);
  const q = answerable.find((x) => x.id === qid) ?? answerable[0];
  const picked = mmr(
    q.vec,
    chunks.map((c) => c.vec),
    5,
    lambda,
  );
  const sections = picked.map((i) => chunks[i].section);
  const distinct = new Set(sections).size;

  return (
    <div className="not-prose space-y-3 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px]">
        <select
          value={q.id}
          onChange={(e) => setQid(e.target.value)}
          aria-label="Pertanyaan"
          className="w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
        >
          {answerable.map((x) => (
            <option key={x.id} value={x.id}>
              {x.question}
            </option>
          ))}
        </select>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">lambda</span>
            <span className="font-mono">{lambda.toFixed(2)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={lambda}
            onChange={(e) => setLambda(Number(e.target.value))}
            className="mt-1 w-full accent-[var(--color-fd-primary)]"
          />
        </label>
      </div>
      <ol className="space-y-1.5">
        {picked.map((i, p) => (
          <li key={i} className="flex gap-3 rounded-md border border-fd-border bg-fd-background px-3 py-2 text-xs">
            <span className="font-mono text-fd-muted-foreground">{p + 1}</span>
            <span className="min-w-0">
              <span className="font-medium">{shortSection(chunks[i].section)}</span>
              <span className="ml-2 font-mono text-fd-muted-foreground">cos {cosine(q.vec, chunks[i].vec).toFixed(3)}</span>
              <span className="block truncate text-fd-muted-foreground">{chunks[i].preview}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-fd-muted-foreground">
        {distinct} bagian berbeda di 5 chunk teratas. lambda 1 = urut relevansi saja; makin kecil, makin besar penalti untuk
        chunk yang mirip dengan yang sudah terpilih.
      </p>
    </div>
  );
}
