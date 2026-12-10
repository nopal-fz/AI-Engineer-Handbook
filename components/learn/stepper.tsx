'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';

export type Step = {
  title: string;
  body: ReactNode;
  visual?: ReactNode;
};

/**
 * Step-through explainer used in every chapter's "Cara kerja" section:
 * one step at a time, with previous/next, autoplay, and keyboard arrows.
 */
export function Stepper({ steps, interval = 2600 }: { steps: Step[]; interval?: number }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!playing) return;
    if (i >= steps.length - 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((v) => v + 1), interval);
    return () => clearTimeout(t);
  }, [playing, i, steps.length, interval]);

  const step = steps[i];

  return (
    <div
      className="not-prose rounded-xl border border-fd-border bg-fd-card"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setI((v) => Math.min(v + 1, steps.length - 1));
        if (e.key === 'ArrowLeft') setI((v) => Math.max(v - 1, 0));
      }}
    >
      <ol className="flex gap-1 border-b border-fd-border px-4 pt-4" aria-label="Langkah">
        {steps.map((s, si) => (
          <li key={si} className="flex-1">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setI(si);
              }}
              aria-current={si === i ? 'step' : undefined}
              aria-label={`Langkah ${si + 1}: ${s.title}`}
              className="block w-full pb-3"
            >
              <span
                className={`block h-1 rounded-full transition-colors ${si <= i ? 'bg-fd-primary' : 'bg-fd-border'}`}
              />
            </button>
          </li>
        ))}
      </ol>
      <div className="min-h-[180px] p-5" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={reduce ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
          >
            <p className="font-mono text-[11px] text-fd-muted-foreground">
              Langkah {i + 1} dari {steps.length}
            </p>
            <h4 className="mt-1 font-heading text-lg font-semibold">{step.title}</h4>
            <div className="mt-2 text-sm leading-relaxed [&_code]:rounded [&_code]:bg-fd-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12.5px]">
              {step.body}
            </div>
            {step.visual && <div className="mt-4">{step.visual}</div>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-fd-border px-4 py-3">
        <button
          type="button"
          onClick={() => setI((v) => Math.max(v - 1, 0))}
          disabled={i === 0}
          className="rounded-md border border-fd-border px-3 py-1.5 text-xs disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <button
          type="button"
          onClick={() => {
            if (i >= steps.length - 1) setI(0);
            setPlaying((p) => !p);
          }}
          className="rounded-md px-3 py-1.5 text-xs text-fd-primary"
        >
          {playing ? 'Jeda' : i >= steps.length - 1 ? 'Putar dari awal' : 'Putar otomatis'}
        </button>
        <button
          type="button"
          onClick={() => setI((v) => Math.min(v + 1, steps.length - 1))}
          disabled={i === steps.length - 1}
          className="rounded-md bg-fd-primary px-3 py-1.5 text-xs font-medium text-fd-primary-foreground disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
