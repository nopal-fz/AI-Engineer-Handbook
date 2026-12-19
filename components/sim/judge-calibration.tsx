'use client';

import { useMemo, useState } from 'react';
import { cohenKappa, type Label, type LlmopsData, type ManualLabels } from '@/lib/llmops';
import { useJson } from '@/lib/use-json';
import { PendingRecording } from '@/components/learn/pending-recording';

const LABELS: Label[] = ['BENAR', 'SALAH', 'MENOLAK'];

export function JudgeCalibration() {
  const { data, error } = useJson<LlmopsData>('/data/llmops.json');
  const labels = useJson<ManualLabels>('/data/llmops-labels.json');
  const [version, setVersion] = useState('v1');
  const [cell, setCell] = useState<[Label, Label] | null>(null);

  const pairs = useMemo(() => {
    if (!data || !labels.data) return null;
    return data.questions
      .filter((q) => labels.data!.labels[q.id]?.[version])
      .map((q) => ({ q, human: labels.data!.labels[q.id][version], model: data.runs[version][q.id].judge.label, r: data.runs[version][q.id] }));
  }, [data, labels.data, version]);

  if (error || labels.error) return <PendingRecording />;
  if (!pairs || !data) return <div className="h-[420px] animate-pulse rounded-xl bg-fd-muted" />;

  const cols: Label[] = [...LABELS, ...(pairs.some((p) => p.model === 'TIDAK_JELAS') ? (['TIDAK_JELAS'] as Label[]) : [])];
  const count = (h: Label, m: Label) => pairs.filter((p) => p.human === h && p.model === m).length;
  const agree = pairs.filter((p) => p.human === p.model).length;
  const kappa = cohenKappa(pairs.map((p) => p.human), pairs.map((p) => p.model));
  const selected = cell ? pairs.filter((p) => p.human === cell[0] && p.model === cell[1]) : [];
  const recall = (lab: Label) => {
    const h = pairs.filter((p) => p.human === lab);
    return h.length ? h.filter((p) => p.model === lab).length / h.length : NaN;
  };

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium">Jawaban dari prompt</span>
        {Object.keys(data.prompts).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => (setVersion(v), setCell(null))}
            className={`rounded-md border px-2.5 py-1 ${v === version ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border'}`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[380px] text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left font-medium">Label manual ↓ · penilai →</th>
                {cols.map((c) => (
                  <th key={c} className="p-2 font-mono font-medium">
                    {c === 'TIDAK_JELAS' ? '?' : c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LABELS.map((h) => (
                <tr key={h}>
                  <td className="p-2 font-mono">{h}</td>
                  {cols.map((m) => {
                    const n = count(h, m);
                    const on = cell?.[0] === h && cell?.[1] === m;
                    return (
                      <td key={m} className="p-1">
                        <button
                          type="button"
                          disabled={!n}
                          onClick={() => setCell(on ? null : [h, m])}
                          className={`w-full rounded-md border p-2 font-mono text-sm ${h === m ? 'border-good/50 bg-good/10' : n ? 'border-bad/50 bg-bad/10' : 'border-fd-border text-fd-muted-foreground'} ${on ? 'ring-2 ring-fd-primary' : ''}`}
                        >
                          {n}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-1.5 text-xs">
          <p>
            <span className="font-medium">Sepakat:</span> <span className="font-mono">{agree}/{pairs.length} ({((agree / pairs.length) * 100).toFixed(0)}%)</span>
          </p>
          <p>
            <span className="font-medium">Cohen&apos;s kappa:</span> <span className="font-mono">{kappa.toFixed(2)}</span>
          </p>
          {LABELS.map((l) => (
            <p key={l} className="text-fd-muted-foreground">
              Penilai mengenali {l}: <span className="font-mono">{Number.isNaN(recall(l)) ? 'n/a' : `${(recall(l) * 100).toFixed(0)}%`}</span>
            </p>
          ))}
          <p className="pt-1 text-[11px] text-fd-muted-foreground">Klik sel merah untuk membaca kasus yang tidak disepakati.</p>
        </div>
      </div>

      {selected.length > 0 && (
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {selected.map(({ q, r }) => (
            <li key={q.id} className="rounded-lg border border-fd-border p-3 text-xs">
              <p className="font-medium">
                <span className="font-mono text-fd-muted-foreground">{q.id}</span> {q.question}
              </p>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11.5px]">{r.answer}</pre>
              {labels.data!.notes?.[q.id]?.[version] && <p className="mt-1.5 text-fd-muted-foreground">Catatan label: {labels.data!.notes[q.id][version]}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Penilai: {data.judge}, satu kata per jawaban. Label manual dibuat dengan mencocokkan setiap jawaban ke chunk konteks dan halaman pedoman. {labels.data!.note}
      </p>
    </div>
  );
}
