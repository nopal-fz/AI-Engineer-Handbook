'use client';

import { useMemo, useState } from 'react';
import { isCorrect, mcnemarP, pairedBootstrap, type LlmopsData, type ManualLabels } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const pp = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)} poin`;

/** v1 vs v2 on the same 73 questions: per-question flips, a paired bootstrap interval, and a release gate. */
export function ExperimentDiff({ showGate = true }: { showGate?: boolean }) {
  const { data, error } = useJson<LlmopsData>('/data/llmops.json');
  const labels = useJson<ManualLabels>('/data/llmops-labels.json');
  const [source, setSource] = useState<'manual' | 'judge'>('manual');
  const [maxDrop, setMaxDrop] = useState(0.02);
  const [show, setShow] = useState<'v2' | 'v1' | null>('v1');

  const res = useMemo(() => {
    if (!data || !labels.data) return null;
    const qs = data.questions.filter((q) => source === 'judge' || (labels.data!.labels[q.id]?.v1 && labels.data!.labels[q.id]?.v2));
    const score = (v: string) =>
      qs.map((q) => Number(isCorrect(source === 'judge' ? data.runs[v][q.id].judge.label : labels.data!.labels[q.id][v], q.answerable)));
    const a = score('v1');
    const b = score('v2');
    const tokens = (v: string) => qs.reduce((s, q) => s + (data.runs[v][q.id].spans.find((x) => x.name === 'generate')!.tokens_out ?? 0), 0) / qs.length;
    const ms = (v: string) => qs.reduce((s, q) => s + data.runs[v][q.id].spans.find((x) => x.name === 'generate')!.ms, 0) / qs.length;
    return { qs, a, b, boot: pairedBootstrap(a, b), p: mcnemarP(a, b), tokens: [tokens('v1'), tokens('v2')], ms: [ms('v1'), ms('v2')] };
  }, [data, labels.data, source]);

  if (error || labels.error) return <PendingRecording />;
  if (!res || !data) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const { qs, a, b, boot, p } = res;
  const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
  const flips = qs.map((q, i) => ({ q, from: a[i], to: b[i] })).filter((x) => x.from !== x.to);
  const listed = flips.filter((x) => (show === 'v2' ? x.to > x.from : show === 'v1' ? x.from > x.to : false));
  const pass = boot.lo >= -maxDrop;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium">Sumber penilaian</span>
        {(
          [
            ['manual', 'Label manual'],
            ['judge', 'Penilai LLM'],
          ] as const
        ).map(([k, t]) => (
          <button key={k} type="button" onClick={() => setSource(k)} className={`rounded-md border px-2.5 py-1 ${source === k ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border'}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {(['v1', 'v2'] as const).map((v, i) => (
          <div key={v} className="rounded-lg border border-fd-border p-2.5">
            <p className="font-medium">Prompt {v}</p>
            <p className="mt-1 font-mono text-base">{pct(sum(i ? b : a) / qs.length)}</p>
            <p className="font-mono text-fd-muted-foreground">
              {sum(i ? b : a)}/{qs.length} benar · {res.tokens[i].toFixed(0)} token keluar · {(res.ms[i] / 1000).toFixed(1)} s
            </p>
          </div>
        ))}
        <div className="rounded-lg border border-fd-border p-2.5">
          <p className="font-medium">v2 dikurangi v1</p>
          <p className="mt-1 font-mono text-base">{pp(boot.diff)}</p>
          <p className="font-mono text-fd-muted-foreground">
            95% CI {pp(boot.lo)} sampai {pp(boot.hi)} · McNemar p = {p.toFixed(3)}
          </p>
        </div>
      </div>

      {showGate && (
        <div className={`rounded-lg border p-3 text-xs ${pass ? 'border-good/60' : 'border-bad/60'}`}>
          <label className="block">
            <span className="flex justify-between">
              <span className="font-medium">Batas penurunan yang masih diterima</span>
              <span className="font-mono">{(maxDrop * 100).toFixed(0)} poin</span>
            </span>
            <input type="range" min={0} max={0.15} step={0.01} value={maxDrop} onChange={(e) => setMaxDrop(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-fd-primary)]" />
          </label>
          <p className="mt-2 font-semibold">{pass ? 'Gate lolos: v2 boleh menggantikan v1' : 'Gate menolak: batas bawah interval lebih buruk dari batas'}</p>
          <p className="text-fd-muted-foreground">Aturannya: batas bawah interval 95% dari selisih harus di atas minus batas penurunan.</p>
        </div>
      )}

      <div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium">{flips.length} pertanyaan berubah hasil:</span>
          <button type="button" onClick={() => setShow(show === 'v1' ? null : 'v1')} className={`rounded-md border px-2 py-1 ${show === 'v1' ? 'border-bad bg-bad/10' : 'border-fd-border'}`}>
            Benar di v1, salah di v2 ({flips.filter((x) => x.from > x.to).length})
          </button>
          <button type="button" onClick={() => setShow(show === 'v2' ? null : 'v2')} className={`rounded-md border px-2 py-1 ${show === 'v2' ? 'border-good bg-good/10' : 'border-fd-border'}`}>
            Salah di v1, benar di v2 ({flips.filter((x) => x.to > x.from).length})
          </button>
        </div>
        <ul className="mt-2 max-h-96 space-y-2 overflow-y-auto">
          {listed.map(({ q }) => (
            <li key={q.id} className="rounded-lg border border-fd-border p-3 text-xs">
              <p className="font-medium">
                <span className="font-mono text-fd-muted-foreground">{q.id}</span> {q.question} {!q.answerable && <span className="text-fd-muted-foreground">(tidak ada di pedoman)</span>}
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                {(['v1', 'v2'] as const).map((v) => (
                  <div key={v}>
                    <p className="font-mono text-[10.5px] uppercase text-fd-muted-foreground">{v}</p>
                    <pre className="mt-0.5 whitespace-pre-wrap break-words font-mono text-[11.5px]">{data.runs[v][q.id].answer}</pre>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Benar berarti pertanyaan yang ada jawabannya dijawab dengan benar, atau pertanyaan yang tidak ada di pedoman ditolak. Interval dari paired bootstrap 2.000 kali dengan seed tetap.
      </p>
    </div>
  );
}
