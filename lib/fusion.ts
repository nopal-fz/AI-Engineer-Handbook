/** Ways to combine and reorder rankings: score fusion, reciprocal rank fusion, and MMR. */

import { cosine, type Vec } from './vector';

/** Indices sorted by score, best first. Ties keep the original order. */
export function rankOf(scores: number[]): number[] {
  return scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.i);
}

/** Rescale to [0, 1] so scores from different retrievers can be added. */
export function minMax(scores: number[]): number[] {
  const lo = Math.min(...scores);
  const hi = Math.max(...scores);
  return hi === lo ? scores.map(() => 0) : scores.map((s) => (s - lo) / (hi - lo));
}

/** Weighted sum of min-max normalised scores: alpha × dense + (1 − alpha) × sparse. */
export function hybridScores(dense: number[], sparse: number[], alpha: number): number[] {
  const d = minMax(dense);
  const s = minMax(sparse);
  return d.map((x, i) => alpha * x + (1 - alpha) * s[i]);
}

/**
 * Reciprocal rank fusion (Cormack et al., 2009): each ranking gives 1 / (k + rank) to every item,
 * rank counted from 1. Only positions matter, not raw scores.
 */
export function rrfScores(rankings: number[][], n: number, k = 60): number[] {
  const out = new Array(n).fill(0);
  for (const ranking of rankings) ranking.forEach((item, pos) => (out[item] += 1 / (k + pos + 1)));
  return out;
}

/**
 * Maximal marginal relevance (Carbonell and Goldstein, 1998): pick items one by one, trading
 * relevance to the query (weight lambda) against similarity to items already picked.
 */
export function mmr(query: Vec, items: Vec[], k: number, lambda: number, candidates = items.length): number[] {
  const pool = rankOf(items.map((v) => cosine(query, v))).slice(0, candidates);
  const picked: number[] = [];
  while (picked.length < Math.min(k, pool.length)) {
    let best = -1;
    let bestScore = -Infinity;
    for (const i of pool) {
      if (picked.includes(i)) continue;
      const redundancy = picked.length ? Math.max(...picked.map((p) => cosine(items[i], items[p]))) : 0;
      const score = lambda * cosine(query, items[i]) - (1 - lambda) * redundancy;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    picked.push(best);
  }
  return picked;
}

export type RankMetrics = { hit1: number; hit3: number; mrr: number };

/** hit@1, hit@3 and MRR@10 of rankings against the indices that count as correct. */
export function rankMetrics(rankings: number[][], relevant: Set<number>[]): RankMetrics {
  let hit1 = 0;
  let hit3 = 0;
  let mrr = 0;
  rankings.forEach((r, qi) => {
    const pos = r.slice(0, 10).findIndex((i) => relevant[qi].has(i));
    if (pos === 0) hit1++;
    if (pos >= 0 && pos < 3) hit3++;
    if (pos >= 0) mrr += 1 / (pos + 1);
  });
  const n = Math.max(rankings.length, 1);
  return { hit1: hit1 / n, hit3: hit3 / n, mrr: mrr / n };
}
