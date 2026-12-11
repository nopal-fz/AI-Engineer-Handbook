import { describe, expect, it } from 'vitest';
import { centroid, cohenKappa, cosine, isCorrect, mcnemarP, pairedBootstrap, percentile, psi, replayCache, wilson } from '@/lib/llmops';

describe('llmops statistics (same values as the Python snippets)', () => {
  it('wilson interval', () => {
    const [lo, hi] = wilson(45, 50);
    expect(lo).toBeCloseTo(0.786, 2);
    expect(hi).toBeCloseTo(0.957, 2);
    expect(wilson(0, 0)).toEqual([0, 1]);
  });
  it('cohen kappa', () => {
    const h = ['BENAR', 'BENAR', 'SALAH', 'MENOLAK', 'SALAH', 'BENAR'];
    expect(cohenKappa(h, h)).toBe(1);
    expect(cohenKappa(h, Array(6).fill('BENAR'))).toBeCloseTo(0);
  });
  it('paired bootstrap and McNemar', () => {
    const base = [...Array(60).fill(1), ...Array(13).fill(0)];
    const worse = [...Array(15).fill(0), ...base.slice(15)];
    const r = pairedBootstrap(base, worse);
    expect(r.diff).toBeCloseTo(-15 / 73);
    expect(r.lo).toBeLessThanOrEqual(r.diff);
    expect(r.hi).toBeLessThan(0);
    expect(mcnemarP(base, base)).toBe(1);
    expect(mcnemarP(base, worse)).toBeLessThan(0.001);
    expect(mcnemarP([1, 0], [0, 1])).toBe(1);
  });
  it('psi, percentile, centroid', () => {
    expect(psi({ a: 50, b: 50 }, { a: 50, b: 50 })).toBeCloseTo(0);
    expect(psi({ a: 90, b: 10 }, { a: 40, b: 60 })).toBeGreaterThan(0.25);
    expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
    expect(centroid([[1, 0], [0, 1]], [3, 1])).toEqual([0.75, 0.25]);
    expect(cosine([1, 0], [1, 0])).toBe(1);
  });
  it('correct outcome depends on answerability', () => {
    expect(isCorrect('MENOLAK', false)).toBe(true);
    expect(isCorrect('MENOLAK', true)).toBe(false);
    expect(isCorrect('BENAR', true)).toBe(true);
  });
  it('cache replay counts acceptable and wrong hits', () => {
    const qs = [
      { vec: [1, 0], gold: ['A'], answerable: true },
      { vec: [0.99, 0.141], gold: ['A'], answerable: true },
      { vec: [0.98, 0.199], gold: ['B'], answerable: true },
      { vec: [0, 1], gold: [], answerable: false },
    ];
    const r = replayCache(qs, 0.95);
    expect(r.hits).toBe(2);
    expect(r.wrong).toBe(1);
    expect(replayCache(qs, 0.999).hits).toBe(0);
  });
});

import { wordDiff } from '@/lib/llmops';

describe('wordDiff', () => {
  it('marks added and deleted words and reassembles both sides', () => {
    const a = 'Jawab hanya dari konteks. Sebutkan sumber.';
    const b = 'Jawab singkat hanya dari konteks. Kutip kalimatnya.';
    const d = wordDiff(a, b);
    expect(d.filter((p) => p.kind !== 'add').map((p) => p.text).join('')).toBe(a);
    expect(d.filter((p) => p.kind !== 'del').map((p) => p.text).join('')).toBe(b);
    expect(d.some((p) => p.kind === 'add' && p.text.includes('singkat'))).toBe(true);
  });
});
