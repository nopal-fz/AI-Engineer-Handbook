'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { MULTI_AGENT_PATTERNS, WORKFLOW_PATTERNS } from '@/lib/agent-architectures';
import { activePath, ARCHITECTURES, defaultChoices, type Architecture, type FlowNode } from '@/lib/rag-architectures';

const SETS: Record<string, { items: Architecture[]; label: string; initial: string }> = {
  rag: { items: ARCHITECTURES, label: 'Arsitektur RAG', initial: 'crag' },
  workflow: { items: WORKFLOW_PATTERNS, label: 'Pola workflow', initial: 'chaining' },
  multi: { items: MULTI_AGENT_PATTERNS, label: 'Pola multi-agent', initial: 'supervisor' },
};

const W = 760;
const H = 250;
const BW = 116;
const BH = 40;

function edgePoints(a: FlowNode, b: FlowNode): [number, number, number, number] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const sx = a.x + (Math.sign(dx) * BW) / 2;
    const ex = b.x - (Math.sign(dx) * BW) / 2;
    return [sx, a.y, ex, b.y];
  }
  // Diamonds reach 6 units further up and down than boxes.
  const extra = (n: FlowNode) => (n.kind === 'decision' ? 6 : 0);
  return [a.x, a.y + Math.sign(dy) * (BH / 2 + extra(a)), b.x, b.y - Math.sign(dy) * (BH / 2 + extra(b))];
}

export function ArchitectureFlow({ set = 'rag' }: { set?: keyof typeof SETS }) {
  const { items, label, initial } = SETS[set];
  const [archId, setArchId] = useState(initial);
  const arch = items.find((a) => a.id === archId)!;
  const [choices, setChoices] = useState<Record<string, string>>(() => defaultChoices(arch));
  const [step, setStep] = useState(99);
  const reduce = useReducedMotion();

  const path = useMemo(() => activePath(arch, choices), [arch, choices]);
  const byId = Object.fromEntries(arch.nodes.map((n) => [n.id, n]));

  useEffect(() => {
    if (step >= path.nodes.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), 520);
    return () => clearTimeout(t);
  }, [step, path.nodes.length]);

  const play = () => setStep(reduce ? 99 : 1);
  const litNodes = new Set(path.nodes.slice(0, step));
  const litEdges = new Set(path.edges.slice(0, Math.max(step - 1, 0)));

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={label}>
        {items.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={a.id === archId}
            onClick={() => {
              setArchId(a.id);
              setChoices(defaultChoices(a));
              setStep(reduce ? 99 : 1);
            }}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              a.id === archId ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border hover:border-fd-primary/60'
            }`}
          >
            {a.name}
          </button>
        ))}
      </div>

      <p className="text-sm leading-relaxed">
        {arch.summary}{' '}
        {arch.source && (
          <a href={arch.source.url} className="text-fd-primary underline-offset-2 hover:underline">
            {arch.source.label}
          </a>
        )}
      </p>

      <div className="overflow-x-auto rounded-lg border border-fd-border bg-fd-background">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px]" role="img" aria-label={`Alur ${arch.name}`}>
          <defs>
            <marker id={`af-arrow-${set}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--color-fd-muted-foreground)" />
            </marker>
            <marker id={`af-arrow-lit-${set}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--color-fd-primary)" />
            </marker>
          </defs>
          {arch.edges.map((e) => {
            const a = byId[e.from];
            const b = byId[e.to];
            const key = `${e.from}->${e.to}`;
            const lit = litEdges.has(key);
            let d: string;
            if (e.route === 'over') {
              // Self-RAG retry loop: over the top, clear of the boxes.
              d = `M${a.x} ${a.y - BH / 2 - 6}V22H${b.x}V${b.y - BH / 2}`;
            } else if (e.route === 'back') {
              // Agent loop: from the observation back up to the decision.
              d = `M${a.x - BW / 2} ${a.y}H${b.x}V${b.y + BH / 2 + 6}`;
            } else {
              const [sx, sy, ex, ey] = edgePoints(a, b);
              d = Math.abs(sy - ey) < 1 || Math.abs(sx - ex) < 1 ? `M${sx} ${sy}L${ex} ${ey}` : `M${sx} ${sy}H${(sx + ex) / 2}V${ey}H${ex}`;
            }
            const [lx, ly] = e.route === 'over' ? [(a.x + b.x) / 2, 26] : [(a.x + b.x) / 2, (a.y + b.y) / 2];
            return (
              <g key={key}>
                <path
                  d={d}
                  fill="none"
                  stroke={lit ? 'var(--color-fd-primary)' : 'var(--color-fd-muted-foreground)'}
                  strokeOpacity={lit ? 1 : 0.45}
                  strokeWidth={lit ? 2 : 1.2}
                  markerEnd={`url(#${lit ? 'af-arrow-lit' : 'af-arrow'}-${set})`}
                />
                {e.label && (
                  <text
                    x={lx + (Math.abs(a.y - b.y) > 1 && e.route !== 'over' ? 8 : 0)}
                    y={ly - 7}
                    textAnchor={Math.abs(a.y - b.y) > 1 && e.route !== 'over' ? 'start' : 'middle'}
                    fontSize="10.5"
                    fill={lit ? 'var(--color-fd-primary)' : 'var(--color-fd-muted-foreground)'}
                  >
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}
          {arch.nodes.map((n) => {
            const lit = litNodes.has(n.id);
            const fill = lit ? 'var(--color-amber-soft)' : 'var(--color-fd-card)';
            const stroke = lit ? 'var(--color-fd-primary)' : 'var(--color-fd-border)';
            return (
              <motion.g
                key={n.id}
                initial={false}
                animate={{ opacity: lit || step >= path.nodes.length ? 1 : 0.55 }}
                transition={{ duration: 0.2 }}
              >
                {n.kind === 'decision' ? (
                  <polygon
                    points={`${n.x - BW / 2},${n.y} ${n.x},${n.y - BH / 2 - 6} ${n.x + BW / 2},${n.y} ${n.x},${n.y + BH / 2 + 6}`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={lit ? 2 : 1.2}
                  />
                ) : (
                  <rect
                    x={n.x - BW / 2}
                    y={n.y - BH / 2}
                    width={BW}
                    height={BH}
                    rx={n.kind === 'start' || n.kind === 'end' ? BH / 2 : 8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={lit ? 2 : 1.2}
                  />
                )}
                <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--color-fd-foreground)">
                  {n.label}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        {arch.decisions.map((d) => (
          <label key={d.id} className="text-xs">
            <span className="font-medium">{d.question}</span>
            <select
              value={choices[d.id]}
              onChange={(e) => {
                setChoices((c) => ({ ...c, [d.id]: e.target.value }));
                setStep(reduce ? 99 : 1);
              }}
              className="mt-1 block rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
            >
              {d.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button type="button" onClick={play} className="rounded-md bg-fd-primary px-3 py-1.5 text-xs font-medium text-fd-primary-foreground">
          Jalankan alurnya
        </button>
      </div>

      <ul className="grid grid-cols-1 gap-1.5 text-xs text-fd-muted-foreground sm:grid-cols-2">
        {arch.nodes
          .filter((n) => n.note)
          .map((n) => (
            <li key={n.id}>
              <span className="font-medium text-fd-foreground">{n.label}:</span> {n.note}
            </li>
          ))}
      </ul>
    </div>
  );
}
