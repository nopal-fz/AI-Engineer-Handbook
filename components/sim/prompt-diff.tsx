'use client';

import { wordDiff, type LlmopsData } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';

export function PromptDiff() {
  const { data, error } = useJson<LlmopsData>('/data/llmops.json');
  if (error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!data) return <div className="h-[260px] animate-pulse rounded-xl bg-fd-muted" />;
  const parts = wordDiff(data.prompts.v1, data.prompts.v2);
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
