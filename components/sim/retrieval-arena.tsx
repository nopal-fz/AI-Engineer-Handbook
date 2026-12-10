'use client';

import { useMemo, useState } from 'react';
import { bm25Scores, buildBm25, idf, tokenize } from '@/lib/bm25';
import { hybridScores, rankMetrics, rankOf, rrfScores } from '@/lib/fusion';
import { cosine } from '@/lib/vector';
import { useJson } from '@/lib/use-json';
import { shortSection, type Corpus, type Embeddings } from '@/lib/handbook-data';

type Method = 'dense' | 'bm25' | 'hybrid' | 'rrf';
const LABEL: Record<Method, string> = { dense: 'Dense', bm25: 'BM25', hybrid: 'Hybrid (bobot)', rrf: 'RRF' };
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function RetrievalArena() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const corpus = useJson<Corpus>('/data/corpus.json');
  const [qid, setQid] = useState('a19');
  const [alpha, setAlpha] = useState(0.7);
  const [k, setK] = useState(60);

  const ready = emb.data && corpus.data;
  const index = useMemo(() => (corpus.data ? buildBm25(corpus.data.chunks.map((c) => c.text)) : null), [corpus.data]);

  const perQuery = useMemo(() => {
    if (!emb.data || !index) return null;
    return emb.data.queries.map((q) => {
      const dense = emb.data!.chunks.map((c) => cosine(q.vec, c.vec));
      const sparse = bm25Scores(index, q.question);
      return { q, dense, sparse, rd: rankOf(dense), rs: rankOf(sparse) };
    });
  }, [emb.data, index]);

  const metrics = useMemo(() => {
    if (!perQuery || !emb.data) return null;
    const answerable = perQuery.filter((p) => p.q.answerable);
    const relevant = answerable.map(
      (p) => new Set(emb.data!.chunks.map((c, i) => (p.q.gold.includes(c.section) ? i : -1)).filter((i) => i >= 0)),
    );
    const n = emb.data.chunks.length;
    return {
      dense: rankMetrics(answerable.map((p) => p.rd), relevant),
      bm25: rankMetrics(answerable.map((p) => p.rs), relevant),
      hybrid: rankMetrics(answerable.map((p) => rankOf(hybridScores(p.dense, p.sparse, alpha))), relevant),
      rrf: rankMetrics(answerable.map((p) => rankOf(rrfScores([p.rd, p.rs], n, k))), relevant),
      n: answerable.length,
    };
  }, [perQuery, emb.data, alpha, k]);

  if (emb.error || corpus.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!ready || !perQuery || !metrics || !index) return <div className="h-[520px] animate-pulse rounded-xl bg-fd-muted" />;

  const current = perQuery.find((p) => p.q.id === qid) ?? perQuery[0];
  const n = emb.data!.chunks.length;
  const rankings: Record<Method, number[]> = {
    dense: current.rd,
    bm25: current.rs,
    hybrid: rankOf(hybridScores(current.dense, current.sparse, alpha)),
    rrf: rankOf(rrfScores([current.rd, current.rs], n, k)),
  };
  const isGold = (i: number) => current.q.gold.includes(emb.data!.chunks[i].section);
  const terms = [...new Set(tokenize(current.q.question))];
  const answerable = emb.data!.queries.filter((q) => q.answerable);

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <label className="block">
        <span className="text-xs font-medium">Pertanyaan</span>
        <select
          value={current.q.id}
          onChange={(e) => setQid(e.target.value)}
          className="mt-1 w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
        >
          {answerable.map((q) => (
            <option key={q.id} value={q.id}>
              {q.style === 'formal' ? '' : '(santai) '}
              {q.question}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-fd-muted-foreground">Kata yang dipakai BM25 (idf):</span>
        {terms.length ? (
          terms.map((t) => (
            <span key={t} className="rounded bg-fd-muted px-1.5 py-0.5 font-mono">
              {t} <span className="text-fd-muted-foreground">{index.df.has(t) ? idf(index, t).toFixed(2) : 'tidak ada'}</span>
            </span>
          ))
        ) : (
          <span>semua kata termasuk stopword</span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Bobot dense di hybrid (alpha)</span>
            <span className="font-mono">{alpha.toFixed(2)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={alpha}
            onChange={(e) => setAlpha(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--color-fd-primary)]"
          />
          <span className="text-[11px] text-fd-muted-foreground">0 = BM25 saja, 1 = dense saja</span>
        </label>
        <label className="block text-xs">
          <span className="flex justify-between">
            <span className="font-medium">Konstanta k di RRF</span>
            <span className="font-mono">{k}</span>
          </span>
          <input
            type="range"
            min={1}
            max={120}
            step={1}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--color-fd-primary)]"
          />
          <span className="text-[11px] text-fd-muted-foreground">k kecil = peringkat atas sangat dominan</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(rankings) as Method[]).map((m) => {
          const goldPos = rankings[m].findIndex(isGold);
          return (
            <div key={m} className="rounded-lg border border-fd-border bg-fd-background p-2.5">
              <p className="flex justify-between text-xs font-semibold">
                {LABEL[m]}
                <span className={goldPos === 0 ? 'text-good' : 'text-bad'}>jawaban #{goldPos + 1}</span>
              </p>
              <ol className="mt-2 space-y-1">
                {rankings[m].slice(0, 5).map((i, pos) => (
                  <li
                    key={i}
                    className={`truncate rounded px-1.5 py-1 text-[11px] ${isGold(i) ? 'bg-good/15 font-medium' : 'bg-fd-muted/60'}`}
                    title={emb.data!.chunks[i].section}
                  >
                    {pos + 1}. {shortSection(emb.data!.chunks[i].section)}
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
            Semua {metrics.n} pertanyaan yang bisa dijawab, dengan alpha {alpha.toFixed(2)} dan k {k}
          </caption>
          <thead className="text-fd-muted-foreground">
            <tr className="border-b border-fd-border">
              <th className="py-1.5 pr-3 font-medium">Metode</th>
              <th className="py-1.5 pr-3 font-medium">hit@1</th>
              <th className="py-1.5 pr-3 font-medium">hit@3</th>
              <th className="py-1.5 font-medium">MRR@10</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {(Object.keys(LABEL) as Method[]).map((m) => (
              <tr key={m} className="border-b border-fd-border/60">
                <td className="py-1.5 pr-3 font-sans">{LABEL[m]}</td>
                <td className="py-1.5 pr-3">{pct(metrics[m].hit1)}</td>
                <td className="py-1.5 pr-3">{pct(metrics[m].hit3)}</td>
                <td className="py-1.5">{metrics[m].mrr.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
