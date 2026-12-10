/** Small vector helpers used by the embedding and indexing widgets. */

export type Vec = readonly number[];

export function dot(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function norm(a: Vec): number {
  return Math.sqrt(dot(a, a));
}

export function cosine(a: Vec, b: Vec): number {
  const n = norm(a) * norm(b);
  return n === 0 ? 0 : dot(a, b) / n;
}

export function l2(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

export function normalize(a: Vec): number[] {
  const n = norm(a);
  return n === 0 ? [...a] : a.map((x) => x / n);
}

/** Indices of the k items with the highest cosine similarity to `q`, best first. */
export function topK(q: Vec, items: Vec[], k: number): { index: number; score: number }[] {
  return items
    .map((v, index) => ({ index, score: cosine(q, v) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, k);
}
