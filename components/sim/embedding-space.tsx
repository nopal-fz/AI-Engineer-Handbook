'use client';

import { useEffect, useMemo, useState } from 'react';
import { cosine, topK } from '@/lib/vector';

type ChunkRow = { id: string; section: string; pages: number[]; chars: number; preview: string; xy: number[]; vec: number[] };
type QueryRow = {
  id: string;
  question: string;
  style: string;
  answerable: boolean;
  gold: string[];
  xy: number[];
  vec: number[];
  vec_noprefix?: number[];
};
type Data = {
  model: string;
  dim: number;
  pca: { explained_variance: number[] };
  metrics: {
    n_answerable: number;
    with_prefix: Record<string, number>;
    without_prefix: Record<string, number>;
  };
  chunks: ChunkRow[];
  queries: QueryRow[];
};

const W = 560;
const H = 380;
const PAD = 28;

function useData() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch('/data/embeddings.json')
      .then((r) => r.json())
      .then((d: Data) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

const shortLabel = (section: string) => {
  const s = section.split(' | ').pop() ?? section;
  return s.replace(/^([A-Z])\. .*/, '$1');
};

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function EmbeddingSpace() {
  const { data, error } = useData();
  const [qid, setQid] = useState('a08');
  const [noPrefix, setNoPrefix] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const scale = useMemo(() => {
    if (!data) return null;
    const pts = [...data.chunks.map((c) => c.xy), ...data.queries.map((q) => q.xy)];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return {
      x: (v: number) => PAD + ((v - x0) / (x1 - x0)) * (W - 2 * PAD),
      y: (v: number) => H - PAD - ((v - y0) / (y1 - y0)) * (H - 2 * PAD),
    };
  }, [data]);

  if (error) return <p className="text-sm text-bad">Data embedding gagal dimuat.</p>;
  if (!data || !scale) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const query = data.queries.find((q) => q.id === qid) ?? data.queries[0];
  const usePrefixless = noPrefix && !!query.vec_noprefix;
  const qvec = usePrefixless ? query.vec_noprefix! : query.vec;
  const ranking = topK(
    qvec,
    data.chunks.map((c) => c.vec),
    5,
  );
  const top3 = new Set(ranking.slice(0, 3).map((r) => r.index));
  const isGold = (i: number) => query.gold.includes(data.chunks[i].section);
  const explained = data.pca.explained_variance.reduce((a, b) => a + b, 0);
  const groups = {
    formal: data.queries.filter((q) => q.answerable && q.style === 'formal'),
    casual: data.queries.filter((q) => q.answerable && q.style !== 'formal'),
    none: data.queries.filter((q) => !q.answerable),
  };

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1">
          <span className="text-xs font-medium">Pertanyaan dari golden set</span>
          <select
            value={query.id}
            onChange={(e) => setQid(e.target.value)}
            className="mt-1 w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
          >
            <optgroup label="Bisa dijawab, formal">
              {groups.formal.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.question}
                </option>
              ))}
            </optgroup>
            <optgroup label="Bisa dijawab, santai">
              {groups.casual.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.question}
                </option>
              ))}
            </optgroup>
            <optgroup label="Tidak ada di dokumen">
              {groups.none.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.question}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className={`flex items-center gap-2 text-xs ${query.vec_noprefix ? '' : 'opacity-40'}`}>
          <input
            type="checkbox"
            checked={noPrefix}
            disabled={!query.vec_noprefix}
            onChange={(e) => setNoPrefix(e.target.checked)}
            className="size-4 accent-[var(--color-fd-primary)]"
          />
          Tanpa awalan <code className="rounded bg-fd-muted px-1">query: </code>
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full rounded-lg border border-fd-border bg-fd-background"
            role="img"
            aria-label="Peta 2D chunk dan pertanyaan"
          >
            {ranking.slice(0, 3).map((r, i) => (
              <line
                key={r.index}
                x1={scale.x(query.xy[0])}
                y1={scale.y(query.xy[1])}
                x2={scale.x(data.chunks[r.index].xy[0])}
                y2={scale.y(data.chunks[r.index].xy[1])}
                stroke="var(--color-fd-primary)"
                strokeOpacity={1 - i * 0.3}
                strokeWidth={i === 0 ? 2 : 1.2}
                strokeDasharray={i === 0 ? undefined : '4 3'}
              />
            ))}
            {data.chunks.map((c, i) => {
              const bab2 = c.section.startsWith('BAB II');
              return (
                <g
                  key={c.id}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  className="cursor-default"
                >
                  <circle
                    cx={scale.x(c.xy[0])}
                    cy={scale.y(c.xy[1])}
                    r={top3.has(i) ? 9 : 7}
                    fill={bab2 ? 'var(--color-sky)' : 'var(--color-fd-muted-foreground)'}
                    fillOpacity={top3.has(i) || hover === i ? 0.95 : 0.45}
                    stroke={isGold(i) ? 'var(--color-good)' : 'none'}
                    strokeWidth={2.5}
                  />
                  <text
                    x={scale.x(c.xy[0])}
                    y={scale.y(c.xy[1]) + 3.5}
                    textAnchor="middle"
                    fontSize="9"
                    fill="var(--color-fd-background)"
                    fontWeight="700"
                  >
                    {shortLabel(c.section)}
                  </text>
                </g>
              );
            })}
            <g>
              <rect
                x={scale.x(query.xy[0]) - 7}
                y={scale.y(query.xy[1]) - 7}
                width={14}
                height={14}
                transform={`rotate(45 ${scale.x(query.xy[0])} ${scale.y(query.xy[1])})`}
                fill="var(--color-fd-primary)"
              />
            </g>
          </svg>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fd-muted-foreground">
            <span>◆ pertanyaan</span>
            <span>● abu-abu: BAB I</span>
            <span className="text-sky">● biru: BAB II</span>
            <span className="text-good">○ cincin hijau: bagian yang benar</span>
            <span>garis: 3 terdekat</span>
          </div>
          {hover !== null && (
            <p className="mt-2 rounded bg-fd-muted p-2 text-xs">
              <span className="font-semibold">{data.chunks[hover].section}</span> · hlm.{' '}
              {data.chunks[hover].pages.join('-')} · cosine {cosine(qvec, data.chunks[hover].vec).toFixed(3)}
              <br />
              <span className="text-fd-muted-foreground">{data.chunks[hover].preview}...</span>
            </p>
          )}
        </div>

        <div>
          <p className="text-xs font-medium">5 chunk teratas (cosine di {data.dim} dimensi)</p>
          <ol className="mt-2 space-y-1.5">
            {ranking.map((r, i) => (
              <li
                key={r.index}
                className={`rounded-md border px-2.5 py-1.5 text-xs ${
                  isGold(r.index) ? 'border-good bg-good/10' : 'border-fd-border'
                }`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-medium">
                    {i + 1}. {data.chunks[r.index].section.split(' | ').pop()}
                  </span>
                  <span className="font-mono">{r.score.toFixed(3)}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-fd-muted-foreground">{data.chunks[r.index].preview}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-fd-muted-foreground">
            {query.answerable
              ? `Jawaban ada di: ${query.gold.map((g) => g.split(' | ').pop()).join(', ')}.`
              : 'Jawabannya tidak ada di dokumen, tapi retrieval tetap mengembalikan chunk dengan skor yang tidak jauh berbeda.'}
          </p>
        </div>
      </div>

      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <p className="rounded-lg bg-fd-muted p-3 leading-relaxed">
          Peta ini hasil PCA dari {data.dim} dimensi ke 2 dimensi dan hanya menyimpan {pct(explained)} variasi data. Jarak
          di peta cuma perkiraan kasar. Urutan di kanan dihitung dari vektor lengkap, jadi bisa saja titik yang
          kelihatan dekat di peta bukan yang teratas.
        </p>
        <p className="rounded-lg bg-fd-muted p-3 leading-relaxed">
          Di {data.metrics.n_answerable} pertanyaan yang bisa dijawab, chunk teratas berasal dari bagian yang benar
          sebanyak <b>{pct(data.metrics.with_prefix['hit@1'])}</b> dengan awalan dan{' '}
          <b>{pct(data.metrics.without_prefix['hit@1'])}</b> tanpa awalan (hit@1). Untuk 3 teratas (hit@3):{' '}
          {pct(data.metrics.with_prefix['hit@3'])} dan {pct(data.metrics.without_prefix['hit@3'])}.
        </p>
      </div>
    </div>
  );
}
