import { describe, expect, it } from 'vitest';
import { hitAtK, ndcgAtK, precisionAtK, recallAtK, reciprocalRank } from '@/lib/metrics';

const R = [false, true, false, true, false];

describe('retrieval metrics', () => {
  it('hit@k', () => {
    expect(hitAtK(R, 1)).toBe(0);
    expect(hitAtK(R, 2)).toBe(1);
  });
  it('recall@k and precision@k', () => {
    expect(recallAtK(R, 2)).toBe(0.5);
    expect(recallAtK(R, 4)).toBe(1);
    expect(precisionAtK(R, 4)).toBe(0.5);
    expect(recallAtK(R, 4, 4)).toBe(0.5); // two of four relevant items exist outside the list
  });
  it('reciprocal rank', () => {
    expect(reciprocalRank(R)).toBe(0.5);
    expect(reciprocalRank([false, false], 2)).toBe(0);
  });
  it('nDCG is 1 for the ideal order and lower otherwise', () => {
    expect(ndcgAtK([true, true, false], 3)).toBe(1);
    const v = ndcgAtK(R, 5);
    const expected = (1 / Math.log2(3) + 1 / Math.log2(5)) / (1 + 1 / Math.log2(3));
    expect(v).toBeCloseTo(expected);
    expect(v).toBeLessThan(1);
  });
});
