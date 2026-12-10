'use client';

import { useEffect, useMemo, useState } from 'react';
import { bruteForce, build, randomPoints, search, type Point } from '@/lib/hnsw';

const N = 120;
const SIZE = 260;
const PAD = 12;

const px = (p: Point) => PAD + p.x * (SIZE - 2 * PAD);
const py = (p: Point) => PAD + p.y * (SIZE - 2 * PAD);

export function HnswVisualizer() {
  const [seed, setSeed] = useState(3);
  const [ef, setEf] = useState(8);
  const [query, setQuery] = useState<Point>({ x: 0.72, y: 0.28 });
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const points = useMemo(() => randomPoints(N, seed), [seed]);
  const graph = useMemo(() => build(points, { M: 4, efConstruction: 24, seed }), [points, seed]);
  const result = useMemo(() => search(graph, query, 3, ef), [graph, query, ef]);
  const truth = useMemo(() => bruteForce(points, query, 3), [points, query]);
  const layers = Array.from({ length: graph.maxLevel + 1 }, (_, i) => graph.maxLevel - i);

  const total = result.steps.length;
  const shown = Math.min(step, total);
  const done = shown >= total;

  useEffect(() => {
    if (!playing) return;
    if (shown >= total) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), 450);
    return () => clearTimeout(t);
  }, [playing, shown, total]);

  const restart = (q?: Point) => {
    if (q) setQuery(q);
    setStep(0);
    setPlaying(true);
  };

  const visitedSteps = result.steps.slice(0, shown);
  const current = visitedSteps.at(-1);
  const recall = result.results.filter((r) => truth.includes(r)).length;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <p className="text-sm text-fd-muted-foreground">
        {N} titik acak, dibangun jadi graf HNSW dengan M = 4. Klik di panel mana pun untuk memindahkan titik query (◆),
        lalu lihat pencarian turun dari layer teratas ke layer 0.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {layers.map((layer) => {
          const nodes = [...graph.neighbours[layer].keys()];
          const stepsHere = visitedSteps.filter((s) => s.layer === layer);
          const checked = new Set(stepsHere.flatMap((s) => s.checked));
          const expanded = new Set(stepsHere.map((s) => s.from));
          const active = current?.layer === layer;
          return (
            <figure
              key={layer}
              className={`rounded-lg border bg-fd-background p-2 ${active ? 'border-fd-primary' : 'border-fd-border'}`}
            >
              <figcaption className="mb-1 flex justify-between text-[11px]">
                <span className="font-semibold">Layer {layer}</span>
                <span className="text-fd-muted-foreground">{nodes.length} node</span>
              </figcaption>
              <svg
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                className="w-full cursor-crosshair"
                role="img"
                aria-label={`Layer ${layer} dengan ${nodes.length} node`}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - r.left) / r.width) * SIZE;
                  const y = ((e.clientY - r.top) / r.height) * SIZE;
                  restart({
                    x: Math.min(1, Math.max(0, (x - PAD) / (SIZE - 2 * PAD))),
                    y: Math.min(1, Math.max(0, (y - PAD) / (SIZE - 2 * PAD))),
                  });
                }}
              >
                {nodes.flatMap((n) =>
                  (graph.neighbours[layer].get(n) ?? []).map((m) =>
                    n < m ? (
                      <line
                        key={`${n}-${m}`}
                        x1={px(points[n])}
                        y1={py(points[n])}
                        x2={px(points[m])}
                        y2={py(points[m])}
                        stroke="var(--color-fd-muted-foreground)"
                        strokeOpacity={layer === 0 ? 0.18 : 0.35}
                        strokeWidth={0.8}
                      />
                    ) : null,
                  ),
                )}
                {stepsHere.map((s, i) =>
                  s.checked.map((c) => (
                    <line
                      key={`v${i}-${c}`}
                      x1={px(points[s.from])}
                      y1={py(points[s.from])}
                      x2={px(points[c])}
                      y2={py(points[c])}
                      stroke="var(--color-fd-primary)"
                      strokeOpacity={0.55}
                      strokeWidth={1.2}
                    />
                  )),
                )}
                {nodes.map((n) => {
                  const isResult = done && layer === 0 && result.results.includes(n);
                  const isTruth = done && layer === 0 && truth.includes(n);
                  return (
                    <circle
                      key={n}
                      cx={px(points[n])}
                      cy={py(points[n])}
                      r={expanded.has(n) || isResult ? 4.2 : 2.6}
                      fill={
                        isResult
                          ? 'var(--color-good)'
                          : expanded.has(n)
                            ? 'var(--color-fd-primary)'
                            : checked.has(n)
                              ? 'var(--color-sky)'
                              : 'var(--color-fd-muted-foreground)'
                      }
                      fillOpacity={expanded.has(n) || checked.has(n) || isResult ? 1 : 0.55}
                      stroke={isTruth && !isResult ? 'var(--color-bad)' : 'none'}
                      strokeWidth={2}
                    />
                  );
                })}
                <rect
                  x={px(query) - 5}
                  y={py(query) - 5}
                  width={10}
                  height={10}
                  transform={`rotate(45 ${px(query)} ${py(query)})`}
                  fill="var(--color-fd-foreground)"
                />
              </svg>
            </figure>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={() => (done ? restart() : setPlaying((p) => !p))}
          className="rounded-md bg-fd-primary px-3 py-1.5 font-medium text-fd-primary-foreground"
        >
          {done ? 'Ulangi pencarian' : playing ? 'Jeda' : shown === 0 ? 'Mulai pencarian' : 'Lanjut'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.min(s + 1, total));
          }}
          disabled={done}
          className="rounded-md border border-fd-border px-3 py-1.5 disabled:opacity-40"
        >
          Satu langkah
        </button>
        <label className="flex items-center gap-2">
          ef
          <input
            type="range"
            min={1}
            max={32}
            value={ef}
            onChange={(e) => {
              setEf(Number(e.target.value));
              setStep(total);
              setPlaying(false);
            }}
            className="accent-[var(--color-fd-primary)]"
          />
          <span className="w-6 font-mono">{ef}</span>
        </label>
        <button
          type="button"
          onClick={() => {
            setSeed((s) => s + 1);
            setStep(0);
            setPlaying(false);
          }}
          className="rounded-md border border-fd-border px-3 py-1.5"
        >
          Titik acak baru
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        <Stat label="Langkah" value={`${shown} / ${total}`} />
        <Stat label="Jarak dihitung (HNSW)" value={result.distanceCalls} />
        <Stat label="Jarak dihitung (flat)" value={N} />
        <Stat label="Tetangga benar di top-3" value={`${recall} / 3`} tone={recall === 3 ? 'good' : 'bad'} />
      </div>
      <p className="text-[11px] text-fd-muted-foreground">
        Oranye: node yang tetangganya sedang diperiksa. Biru: tetangga yang jaraknya sudah dihitung. Hijau: hasil akhir.
        Lingkar merah: tetangga sebenarnya yang terlewat. Turunkan ef ke 1 dan pindahkan query beberapa kali untuk melihat
        kapan HNSW melewatkan tetangga terdekat.
      </p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
      <p className="text-[11px] text-fd-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-mono text-base font-semibold ${tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : ''}`}>
        {value}
      </p>
    </div>
  );
}
