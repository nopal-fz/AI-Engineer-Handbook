'use client';

import { useMemo, useState } from 'react';
import { bm25Scores, buildBm25 } from '@/lib/bm25';
import { rankOf, rrfScores } from '@/lib/fusion';
import { cosine } from '@/lib/vector';
import { useJson } from '@/lib/use-json';
import { shortSection, type Corpus, type Embeddings, type QueryVariants, type Variant } from '@/lib/handbook-data';

const KIND: Record<Variant['kind'], string> = {
  rewrite: 'Rewrite',
  stepback: 'Step-back',
  hyde: 'HyDE',
  multi: 'Multi-query',
  decompose: 'Decomposition',
};

export function QueryTransformLab() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const corpus = useJson<Corpus>('/data/corpus.json');
  const variants = useJson<QueryVariants>('/data/query-variants.json');
  const [qid, setQid] = useState('a19');

  const index = useMemo(() => (corpus.data ? buildBm25(corpus.data.chunks.map((c) => c.text)) : null), [corpus.data]);

  if (emb.error || corpus.error || variants.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!emb.data || !variants.data || !index) return <div className="h-[460px] animate-pulse rounded-xl bg-fd-muted" />;

  const chunks = emb.data.chunks;
  const n = chunks.length;
  const entry = variants.data.queries.find((q) => q.id === qid) ?? variants.data.queries[0];
  const original = emb.data.queries.find((q) => q.id === entry.id)!;
  const isGold = (i: number) => original.gold.includes(chunks[i].section);

  // Hybrid ranking (dense + BM25 fused with RRF), the same default as the retrieval chapter.
  const hybridRank = (text: string, vec: number[]) =>
    rankOf(rrfScores([rankOf(chunks.map((c) => cosine(vec, c.vec))), rankOf(bm25Scores(index, text))], n, 60));
  const goldRank = (ranking: number[]) => ranking.findIndex(isGold) + 1;

  const base = hybridRank(original.question, original.vec);
  const rows: { label: string; text: string; ranking: number[] }[] = [
    { label: 'Pertanyaan asli', text: original.question, ranking: base },
  ];
  for (const kind of ['rewrite', 'stepback', 'hyde'] as const) {
    const v = entry.variants.find((x) => x.kind === kind);
    if (v) rows.push({ label: KIND[kind], text: v.text, ranking: hybridRank(v.text, v.vec) });
  }
  for (const kind of ['multi', 'decompose'] as const) {
    const vs = entry.variants.filter((x) => x.kind === kind);
    if (!vs.length) continue;
    const rankings = [base, ...vs.map((v) => hybridRank(v.text, v.vec))];
    rows.push({
      label: `${KIND[kind]} + RRF`,
      text: vs.map((v) => `• ${v.text}`).join('\n'),
      ranking: rankOf(rrfScores(rankings, n, 60)),
    });
  }

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5">
        {variants.data.queries.map((q) => {
          const text = emb.data!.queries.find((x) => x.id === q.id)?.question;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setQid(q.id)}
              aria-pressed={q.id === entry.id}
              className={`rounded-md border px-2.5 py-1.5 text-left text-xs ${
                q.id === entry.id ? 'border-fd-primary bg-amber-soft' : 'border-fd-border hover:border-fd-primary/60'
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-fd-muted-foreground">
        Jawaban ada di: <span className="font-medium text-fd-foreground">{original.gold.map(shortSection).join(', ')}</span>.
        Semua baris memakai retrieval hybrid (dense + BM25, digabung RRF).
      </p>

      <div className="space-y-2">
        {rows.map((r) => {
          const g = goldRank(r.ranking);
          return (
            <div key={r.label} className="grid gap-2 rounded-lg border border-fd-border bg-fd-background p-3 grid-cols-1 sm:grid-cols-[130px_minmax(0,1fr)_150px]">
              <p className="text-xs font-semibold">{r.label}</p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-fd-muted-foreground">{r.text}</p>
              <div className="text-xs sm:text-right">
                <span className={`font-mono font-semibold ${g === 1 ? 'text-good' : 'text-bad'}`}>jawaban #{g}</span>
                <p className="mt-0.5 truncate text-[11px] text-fd-muted-foreground" title={chunks[r.ranking[0]].section}>
                  teratas: {shortSection(chunks[r.ranking[0]].section)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-fd-muted-foreground">
        Teks variasi ditulis manual sebagai contoh dari apa yang biasa dihasilkan LLM, tanpa menyalin teks pedoman.
        Embedding-nya dihitung dengan model yang sama (multilingual-e5-small); jawaban HyDE di-embed sebagai dokumen.
      </p>
    </div>
  );
}
