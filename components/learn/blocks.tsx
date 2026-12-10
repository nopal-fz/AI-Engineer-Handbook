import type { ReactNode } from 'react';

/** "Intuisi" box: the everyday analogy that opens every chapter. */
export function Intuisi({ children }: { children: ReactNode }) {
  return (
    <div className="not-prose my-6 rounded-xl border border-fd-primary/40 bg-amber-soft/60 px-5 py-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-amber">Analogi</p>
      <div className="mt-2 text-[15px] leading-relaxed [&_p+p]:mt-2">{children}</div>
    </div>
  );
}

/** Pitfall list item, used under "Kesalahan umum". */
export function Jebakan({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="not-prose my-3 rounded-lg border border-fd-border bg-fd-card px-4 py-3">
      <p className="text-sm font-semibold">
        <span aria-hidden className="mr-2 text-bad">
          ✕
        </span>
        {title}
      </p>
      <div className="mt-1 text-sm leading-relaxed text-fd-muted-foreground">{children}</div>
    </div>
  );
}

/** Library versions printed above a block of code tabs. */
export function Versi({ children }: { children: ReactNode }) {
  return <p className="not-prose -mb-2 font-mono text-[11px] text-fd-muted-foreground">Diuji dengan: {children}</p>;
}
