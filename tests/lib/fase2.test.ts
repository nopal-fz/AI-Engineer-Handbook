import { describe, expect, it } from 'vitest';
import { bm25Scores, buildBm25, idf, tokenize } from '@/lib/bm25';
import { hybridScores, minMax, mmr, rankMetrics, rankOf, rrfScores } from '@/lib/fusion';

describe('bm25', () => {
  const docs = [
    'Masa studi S-1 maksimal 14 semester.',
    'Cuti akademik paling banyak 2 semester.',
    'Wisuda dilaksanakan setelah yudisium.',
  ];
  const index = buildBm25(docs);

  it('tokenizes to lower-case words without stopwords', () => {
    expect(tokenize('Berapa masa studi S-1 di Unesa?')).toEqual(['masa', 'studi', 'unesa']);
  });

  it('ranks the document that shares rare terms first', () => {
    expect(rankOf(bm25Scores(index, 'berapa lama masa studi?'))[0]).toBe(0);
    expect(rankOf(bm25Scores(index, 'kapan wisuda'))[0]).toBe(2);
  });

  it('gives rarer terms a larger idf', () => {
    expect(idf(index, 'wisuda')).toBeGreaterThan(idf(index, 'semester'));
    expect(idf(index, 'semester')).toBeGreaterThan(0);
  });

  it('scores zero when nothing matches', () => {
    expect(bm25Scores(index, 'perpustakaan')).toEqual([0, 0, 0]);
  });
});

describe('fusion', () => {
  it('min-max rescales to [0, 1]', () => {
    expect(minMax([2, 4, 6])).toEqual([0, 0.5, 1]);
    expect(minMax([3, 3])).toEqual([0, 0]);
  });

  it('hybrid with alpha 1 or 0 reproduces one retriever', () => {
    const dense = [0.9, 0.2, 0.5];
    const sparse = [1, 8, 2];
    expect(rankOf(hybridScores(dense, sparse, 1))).toEqual(rankOf(dense));
    expect(rankOf(hybridScores(dense, sparse, 0))).toEqual(rankOf(sparse));
  });

  it('rrf rewards items ranked high by both lists', () => {
    const a = [0, 1, 2, 3];
    const b = [1, 0, 3, 2];
    const s = rrfScores([a, b], 4, 60);
    expect(rankOf(s).slice(0, 2).sort()).toEqual([0, 1]);
    expect(s[0]).toBeCloseTo(1 / 61 + 1 / 62);
  });

  it('mmr with lambda 1 is plain relevance ranking and with lower lambda avoids duplicates', () => {
    const q = [1, 0];
    const items = [
      [1, 0.01],
      [1, 0.02],
      [0.7, 0.7],
    ];
    expect(mmr(q, items, 2, 1)).toEqual([0, 1]);
    expect(mmr(q, items, 2, 0.3)).toEqual([0, 2]);
  });

  it('computes hit@k and MRR', () => {
    const m = rankMetrics(
      [
        [3, 1, 2],
        [0, 2, 1],
        [2, 1, 0],
      ],
      [new Set([3]), new Set([1]), new Set([9])],
    );
    expect(m.hit1).toBeCloseTo(1 / 3);
    expect(m.hit3).toBeCloseTo(2 / 3);
    expect(m.mrr).toBeCloseTo((1 + 1 / 3) / 3);
  });
});
