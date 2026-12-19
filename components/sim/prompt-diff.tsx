'use client';

import { PROMPTS, wordDiff } from '@/lib/llmops';

export function PromptDiff() {
  const parts = wordDiff(PROMPTS.v1, PROMPTS.v2);
  return (
    <div className="not-prose space-y-2 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <p className="text-xs font-medium">
        Perubahan dari prompt v1 ke v2 · <span className="text-bad line-through">dihapus</span> · <span className="text-good">ditambah</span>
      </p>
      <pre className="whitespace-pre-wrap break-words rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-[12px] leading-relaxed">
        {parts.map((p, i) =>
          p.kind === 'same' ? (
            <span key={i}>{p.text}</span>
          ) : p.kind === 'add' ? (
            <ins key={i} className="bg-good/15 text-good no-underline">
              {p.text}
            </ins>
          ) : (
            <del key={i} className="bg-bad/10 text-bad">
              {p.text}
            </del>
          ),
        )}
      </pre>
    </div>
  );
}
