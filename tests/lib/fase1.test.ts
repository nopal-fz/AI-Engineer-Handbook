import { describe, expect, it } from 'vitest';
import { clean, report, removePageNumbers, unwrapLines } from '@/lib/cleaning';
import { RAW_TEXT, SAMPLE_TEXT } from '@/lib/sample-text';
import { cosine, dot, l2, norm, normalize, topK } from '@/lib/vector';
import { bruteForce, build, randomPoints, search } from '@/lib/hnsw';

describe('cleaning', () => {
  it('matches the Python cleaning step exactly', () => {
    expect(clean(RAW_TEXT, { pageNumbers: true, unwrapLines: true })).toBe(SAMPLE_TEXT);
  });

  it('drops number-only lines and joins wrapped lines', () => {
    expect(removePageNumbers('satu\n4\ndua')).toBe('satu\ndua');
    expect(unwrapLines('masa studi di\nUNESA maksimal 14 semester.\nD. Judul\nisi')).toBe(
      'masa studi di UNESA maksimal 14 semester.\nD. Judul\nisi',
    );
  });

  it('reports fewer broken lines after cleaning', () => {
    const before = report(RAW_TEXT);
    const after = report(SAMPLE_TEXT);
    expect(before.pageNumberLines).toBeGreaterThan(0);
    expect(after.pageNumberLines).toBe(0);
    expect(after.brokenLines).toBeLessThan(before.brokenLines);
  });
});

describe('vector helpers', () => {
  it('computes dot, norm, cosine and L2', () => {
    expect(dot([1, 2], [3, 4])).toBe(11);
    expect(norm([3, 4])).toBe(5);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([1, 1], [3, 3])).toBeCloseTo(1);
    expect(l2([0, 0], [3, 4])).toBe(5);
  });

  it('cosine ignores length but dot does not', () => {
    expect(cosine([1, 2], [2, 1])).toBeCloseTo(cosine([1, 2], [6, 3]));
    expect(dot([1, 2], [6, 3])).toBe(3 * dot([1, 2], [2, 1]));
    const [a, b] = [normalize([1, 2]), normalize([6, 3])];
    expect(dot(a, b)).toBeCloseTo(cosine([1, 2], [6, 3]));
  });

  it('ranks by cosine', () => {
    const out = topK([1, 0], [[0, 1], [1, 0.1], [-1, 0]], 2);
    expect(out.map((o) => o.index)).toEqual([1, 0]);
  });
});

describe('hnsw', () => {
  const points = randomPoints(300, 7);
  const g = build(points, { M: 6, efConstruction: 32, seed: 7 });

  it('builds a layered graph whose upper layers are smaller', () => {
    const sizes = g.neighbours.map((m) => m.size);
    expect(sizes[0]).toBe(points.length);
    for (let l = 1; l < sizes.length; l++) expect(sizes[l]).toBeLessThan(sizes[l - 1]);
  });

  it('finds the true nearest neighbours most of the time with far fewer distance checks', () => {
    const queries = randomPoints(100, 99);
    let hits = 0;
    let calls = 0;
    for (const q of queries) {
      const res = search(g, q, 5, 24);
      const truth = bruteForce(points, q, 5);
      hits += res.results.filter((r) => truth.includes(r)).length;
      calls += res.distanceCalls;
    }
    expect(hits / (queries.length * 5)).toBeGreaterThan(0.95);
    expect(calls / queries.length).toBeLessThan(points.length / 2);
  });

  it('is deterministic for a seed', () => {
    const again = build(points, { M: 6, efConstruction: 32, seed: 7 });
    expect(again.entry).toBe(g.entry);
    expect(again.levels).toEqual(g.levels);
  });
});
