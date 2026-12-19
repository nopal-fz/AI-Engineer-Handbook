/** Statistics and data types for the Evaluation & LLMOps widgets. Mirrors snippets/llmops/*.py. */

export type Label = 'BENAR' | 'SALAH' | 'MENOLAK' | 'TIDAK_JELAS';
export type Span = { name: string; ms: number; detail?: string; ttft_ms?: number; tokens_in?: number; tokens_out?: number };
export type RunRecord = { id: string; context_ids: string[]; answer: string; spans: Span[]; judge: { label: Label; raw: string; ms: number } };
export type LlmopsQuestion = { id: string; question: string; style: 'formal' | 'casual'; answerable: boolean; gold: string[] };
export type LlmopsData = {
  generator: string;
  judge: string;
  reranker: string;
  hardware: string;
  prompts: Record<string, string>;
  judge_prompt: string;
  questions: LlmopsQuestion[];
  runs: Record<string, Record<string, RunRecord>>;
};
/** The two prompt versions, same text as scripts/precompute/record_llmops.py (tests/lib keep them in sync). */
export const PROMPTS: Record<'v1' | 'v2', string> = {
  v1:
    'Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.\n' +
    'Aturan:\n' +
    '1. Jawab hanya berdasarkan konteks di bawah.\n' +
    '2. Sebutkan nomor sumber dalam kurung siku, misalnya [1].\n' +
    '3. Jika jawabannya tidak ada di konteks, jawab persis: "Tidak ditemukan di pedoman."\n\n' +
    'Konteks:\n{context}\n\nPertanyaan: {question}\nJawaban:',
  v2:
    'Kamu asisten yang menjawab pertanyaan tentang Pedoman Akademik UNESA.\n' +
    'Aturan:\n' +
    "1. Cari kalimat di konteks yang menjawab pertanyaan. Tulis kalimat itu persis setelah 'Kutipan:' beserta nomor sumbernya, misalnya [1].\n" +
    "2. Lalu tulis jawaban singkat setelah 'Jawaban:', hanya dari kutipan itu.\n" +
    '3. Jika tidak ada kalimat yang menjawab, tulis hanya: "Tidak ditemukan di pedoman."\n\n' +
    'Konteks:\n{context}\n\nPertanyaan: {question}',
};

/** Manual labels: question id -> label per prompt version. */
export type ManualLabels = { note: string; labels: Record<string, Record<string, Label>>; notes?: Record<string, Record<string, string>> };

/** A label is a correct outcome when an answerable question is answered right, or an unanswerable one is refused. */
export const isCorrect = (label: Label, answerable: boolean) => (answerable ? label === 'BENAR' : label === 'MENOLAK');

export function wilson(correct: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 1];
  const p = correct / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

export function cohenKappa(a: string[], b: string[]): number {
  const n = a.length;
  const observed = a.filter((x, i) => x === b[i]).length / n;
  const count = (xs: string[]) => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
  const ca = count(a);
  const cb = count(b);
  const keys = new Set([...Object.keys(ca), ...Object.keys(cb)]);
  let expected = 0;
  for (const k of keys) expected += ((ca[k] ?? 0) * (cb[k] ?? 0)) / (n * n);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

/** Small seeded PRNG so the bootstrap gives the same interval on every render. */
export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function pairedBootstrap(a: number[], b: number[], iters = 2000, seed = 1): { diff: number; lo: number; hi: number } {
  const n = a.length;
  const rand = mulberry32(seed);
  const diffs: number[] = [];
  for (let k = 0; k < iters; k++) {
    let s = 0;
    for (let j = 0; j < n; j++) {
      const i = Math.floor(rand() * n);
      s += b[i] - a[i];
    }
    diffs.push(s / n);
  }
  diffs.sort((x, y) => x - y);
  const sum = (xs: number[]) => xs.reduce((p, c) => p + c, 0);
  return { diff: (sum(b) - sum(a)) / n, lo: diffs[Math.floor(0.025 * iters)], hi: diffs[Math.floor(0.975 * iters) - 1] };
}

function comb(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function mcnemarP(a: number[], b: number[]): number {
  const onlyA = a.filter((x, i) => x && !b[i]).length;
  const onlyB = a.filter((x, i) => !x && b[i]).length;
  const n = onlyA + onlyB;
  if (n === 0) return 1;
  const k = Math.min(onlyA, onlyB);
  let s = 0;
  for (let i = 0; i <= k; i++) s += comb(n, i);
  return Math.min(1, (2 * s) / 2 ** n);
}

export function psi(baseline: Record<string, number>, current: Record<string, number>, eps = 1e-4): number {
  const keys = new Set([...Object.keys(baseline), ...Object.keys(current)]);
  const tb = Object.values(baseline).reduce((a, b) => a + b, 0);
  const tc = Object.values(current).reduce((a, b) => a + b, 0);
  let s = 0;
  for (const k of keys) {
    const p = Math.max((baseline[k] ?? 0) / tb, eps);
    const q = Math.max((current[k] ?? 0) / tc, eps);
    s += (q - p) * Math.log(q / p);
  }
  return s;
}

export function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  const k = ((s.length - 1) * p) / 100;
  const lo = Math.floor(k);
  const hi = Math.ceil(k);
  return s[lo] + (s[hi] - s[lo]) * (k - lo);
}

export const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

export function centroid(vecs: number[][], weights?: number[]): number[] {
  const w = weights ?? vecs.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  return vecs[0].map((_, d) => vecs.reduce((s, v, i) => s + v[d] * w[i], 0) / total);
}

export function cosine(a: number[], b: number[]): number {
  return dot(a, b) / (Math.sqrt(dot(a, a)) * Math.sqrt(dot(b, b)));
}

/**
 * Semantic cache replay: queries arrive in order; a query hits when its cosine to an earlier cached query is at
 * least `threshold`. A hit is acceptable when both have the same gold section, or both are unanswerable (the
 * cached refusal is still the right answer).
 */
export function replayCache(qs: { vec: number[]; gold: string[]; answerable: boolean }[], threshold: number) {
  const cached: number[] = [];
  let hits = 0;
  let wrong = 0;
  const pairs: { query: number; matched: number; sim: number; ok: boolean }[] = [];
  qs.forEach((q, i) => {
    let best = -1;
    let bestSim = -1;
    for (const j of cached) {
      const s = dot(q.vec, qs[j].vec);
      if (s > bestSim) [best, bestSim] = [j, s];
    }
    if (best >= 0 && bestSim >= threshold) {
      const m = qs[best];
      const ok = q.answerable === m.answerable && (!q.answerable || q.gold.some((g) => m.gold.includes(g)));
      hits++;
      if (!ok) wrong++;
      pairs.push({ query: i, matched: best, sim: bestSim, ok });
    } else cached.push(i);
  });
  return { hits, wrong, pairs };
}

export type DiffPart = { kind: 'same' | 'add' | 'del'; text: string };

/** Word-level diff (LCS) between two prompt versions; whitespace is kept attached to words. */
export function wordDiff(a: string, b: string): DiffPart[] {
  const A = a.split(/(?<=\s)/);
  const B = b.split(/(?<=\s)/);
  const n = A.length;
  const m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: DiffPart[] = [];
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = out.at(-1);
    if (last && last.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) (push('same', A[i]), i++, j++);
    else if (L[i + 1][j] >= L[i][j + 1]) (push('del', A[i]), i++);
    else (push('add', B[j]), j++);
  }
  while (i < n) push('del', A[i++]);
  while (j < m) push('add', B[j++]);
  return out;
}
