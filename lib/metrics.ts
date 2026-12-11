/** Retrieval metrics for one ranked list with binary relevance. Positions count from 1. */

export function hitAtK(rel: boolean[], k: number): number {
  return rel.slice(0, k).some(Boolean) ? 1 : 0;
}

/** Share of all relevant items that appear in the top k. */
export function recallAtK(rel: boolean[], k: number, totalRelevant = rel.filter(Boolean).length): number {
  return totalRelevant ? rel.slice(0, k).filter(Boolean).length / totalRelevant : 0;
}

/** Share of the top k that is relevant. */
export function precisionAtK(rel: boolean[], k: number): number {
  return k ? rel.slice(0, k).filter(Boolean).length / k : 0;
}

/** 1 / position of the first relevant item, 0 if none in the top k. */
export function reciprocalRank(rel: boolean[], k = rel.length): number {
  const i = rel.slice(0, k).findIndex(Boolean);
  return i < 0 ? 0 : 1 / (i + 1);
}

/** nDCG@k with binary gains: DCG divided by the DCG of the ideal order. */
export function ndcgAtK(rel: boolean[], k: number): number {
  const dcg = (r: boolean[]) => r.slice(0, k).reduce((s, x, i) => s + (x ? 1 / Math.log2(i + 2) : 0), 0);
  const ideal = [...rel].sort((a, b) => Number(b) - Number(a));
  const best = dcg(ideal);
  return best ? dcg(rel) / best : 0;
}
