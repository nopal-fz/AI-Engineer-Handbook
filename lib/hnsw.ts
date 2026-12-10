/**
 * A small, readable HNSW (Malkov and Yashunin, 2016) over 2-D points, used by the Chapter 4 visualizer.
 * It favours clarity over speed: neighbour selection is the simple "keep the M closest" rule,
 * and every search records the steps it took so the UI can replay them.
 */

export type Point = { x: number; y: number };

export type Hnsw = {
  points: Point[];
  /** Highest layer of each node. */
  levels: number[];
  /** neighbours[layer][node] = node ids linked to `node` on that layer. */
  neighbours: Map<number, number[]>[];
  entry: number;
  maxLevel: number;
  M: number;
};

export type SearchStep = {
  layer: number;
  /** Node whose neighbours were inspected. */
  from: number;
  /** Neighbours whose distance to the query was computed in this step. */
  checked: number[];
  /** Best node known after the step. */
  best: number;
};

export type SearchResult = {
  results: number[];
  steps: SearchStep[];
  distanceCalls: number;
};

/** Deterministic PRNG (mulberry32) so the same seed always draws the same graph. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomPoints(n: number, seed: number): Point[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: r(), y: r() }));
}

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Greedy beam search on one layer; returns the `ef` closest nodes found, closest first. */
function searchLayer(
  g: Hnsw,
  q: Point,
  entries: number[],
  ef: number,
  layer: number,
  onStep?: (s: SearchStep) => void,
  count?: { n: number },
): number[] {
  const d = (i: number) => {
    if (count) count.n++;
    return dist(q, g.points[i]);
  };
  const visited = new Set(entries);
  const cand = entries.map((i) => ({ i, d: d(i) }));
  const found = [...cand];
  while (cand.length) {
    cand.sort((a, b) => a.d - b.d);
    const c = cand.shift()!;
    found.sort((a, b) => a.d - b.d);
    if (found.length >= ef && c.d > found[found.length - 1].d) break;
    const checked: number[] = [];
    for (const nb of g.neighbours[layer].get(c.i) ?? []) {
      if (visited.has(nb)) continue;
      visited.add(nb);
      checked.push(nb);
      const nd = d(nb);
      found.sort((a, b) => a.d - b.d);
      if (found.length < ef || nd < found[found.length - 1].d) {
        cand.push({ i: nb, d: nd });
        found.push({ i: nb, d: nd });
        found.sort((a, b) => a.d - b.d);
        if (found.length > ef) found.pop();
      }
    }
    found.sort((a, b) => a.d - b.d);
    onStep?.({ layer, from: c.i, checked, best: found[0].i });
  }
  return found.sort((a, b) => a.d - b.d).map((f) => f.i);
}

export function build(points: Point[], opts: { M: number; efConstruction: number; seed: number }): Hnsw {
  const { M, efConstruction } = opts;
  const r = rng(opts.seed + 1);
  const mL = 1 / Math.log(M);
  const g: Hnsw = { points, levels: [], neighbours: [], entry: -1, maxLevel: -1, M };

  points.forEach((p, id) => {
    const level = Math.floor(-Math.log(1 - r()) * mL);
    g.levels[id] = level;
    while (g.neighbours.length <= level) g.neighbours.push(new Map());
    for (let l = 0; l <= level; l++) g.neighbours[l].set(id, []);

    if (g.entry === -1) {
      g.entry = id;
      g.maxLevel = level;
      return;
    }

    let entries = [g.entry];
    for (let l = g.maxLevel; l > level; l--) entries = searchLayer(g, p, entries, 1, l).slice(0, 1);
    for (let l = Math.min(level, g.maxLevel); l >= 0; l--) {
      const near = searchLayer(g, p, entries, efConstruction, l);
      const maxLinks = l === 0 ? 2 * M : M;
      const chosen = near.slice(0, M);
      g.neighbours[l].set(id, chosen);
      for (const nb of chosen) {
        const links = [...(g.neighbours[l].get(nb) ?? []), id];
        if (links.length > maxLinks) {
          links.sort((a, b) => dist(points[nb], points[a]) - dist(points[nb], points[b]));
          links.length = maxLinks;
        }
        g.neighbours[l].set(nb, links);
      }
      entries = near;
    }
    if (level > g.maxLevel) {
      g.maxLevel = level;
      g.entry = id;
    }
  });
  return g;
}

/** Top-k search: greedy with ef = 1 on the upper layers, beam of width `ef` on layer 0. */
export function search(g: Hnsw, q: Point, k: number, ef: number): SearchResult {
  const steps: SearchStep[] = [];
  const count = { n: 0 };
  let entries = [g.entry];
  for (let l = g.maxLevel; l > 0; l--) {
    entries = searchLayer(g, q, entries, 1, l, (s) => steps.push(s), count).slice(0, 1);
  }
  const found = searchLayer(g, q, entries, Math.max(ef, k), 0, (s) => steps.push(s), count);
  return { results: found.slice(0, k), steps, distanceCalls: count.n };
}

/** Exact top-k by checking every point: what a flat index does. */
export function bruteForce(points: Point[], q: Point, k: number): number[] {
  return points
    .map((p, i) => ({ i, d: dist(q, p) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .map((x) => x.i);
}
