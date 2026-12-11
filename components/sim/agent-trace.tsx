'use client';

import { useState } from 'react';
import { toolMetrics, type AgentTraces, type TraceStep } from '@/lib/agent';
import { useJson } from '@/lib/use-json';

const RUN_LABEL: Record<string, string> = {
  '1.5b-biasa': 'Qwen 1.5B · prompt biasa',
  '1.5b-ketat': 'Qwen 1.5B · prompt "cari dulu"',
  '3b-ketat': 'Qwen 3B · prompt "cari dulu"',
};

function StepCard({ s, n }: { s: TraceStep; n: number }) {
  const tone =
    s.type === 'tool_call' ? 'border-fd-primary/60 bg-amber-soft/40'
    : s.type === 'tool_result' ? 'border-sky/50 bg-sky-soft/40'
    : s.type === 'stopped' ? 'border-bad/60'
    : 'border-good/60';
  const title =
    s.type === 'tool_call' ? `${n}. Model memanggil ${s.name}`
    : s.type === 'tool_result' ? `${n}. Hasil ${s.name} dikirim balik ke model`
    : s.type === 'stopped' ? `${n}. Dihentikan`
    : `${n}. Jawaban akhir`;
  const body =
    s.type === 'tool_call' ? JSON.stringify(s.arguments, null, 1)
    : s.type === 'tool_result' ? (s.content.length > 420 ? `${s.content.slice(0, 420)} ...` : s.content)
    : s.content;
  return (
    <li className={`rounded-lg border p-3 ${tone}`}>
      <p className="text-xs font-semibold">{title}</p>
      <pre className="mt-1.5 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed">{body}</pre>
    </li>
  );
}

export function AgentTrace({ run: initialRun = '1.5b-biasa', task: initialTask = 't1' }: { run?: string; task?: string }) {
  const { data, error } = useJson<AgentTraces>('/data/agent-traces.json');
  const [runId, setRunId] = useState(initialRun);
  const [taskId, setTaskId] = useState(initialTask);
  const [shown, setShown] = useState(99);

  if (error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!data) return <div className="h-[380px] animate-pulse rounded-xl bg-fd-muted" />;

  const run = data.runs.find((r) => r.id === runId) ?? data.runs[0];
  const rec = run.records.find((r) => r.id === taskId) ?? run.records[0];
  const m = toolMetrics(rec.steps, rec.expected_tools);
  const steps = rec.steps.slice(0, shown);
  const select = 'mt-1 block w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm';

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <label className="text-xs">
          <span className="font-medium">Model dan prompt</span>
          <select value={run.id} onChange={(e) => (setRunId(e.target.value), setShown(99))} className={select}>
            {data.runs.map((r) => (
              <option key={r.id} value={r.id}>
                {RUN_LABEL[r.id] ?? r.id}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          <span className="font-medium">Tugas</span>
          <select value={rec.id} onChange={(e) => (setTaskId(e.target.value), setShown(99))} className={select}>
            {run.records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.task}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-fd-muted-foreground">Tool yang seharusnya dipakai:</span>
        {rec.expected_tools.length ? (
          rec.expected_tools.map((t) => (
            <code key={t} className="rounded bg-fd-muted px-1.5 py-0.5">
              {t}
            </code>
          ))
        ) : (
          <span>tidak ada</span>
        )}
        <span className="text-fd-muted-foreground">· dipakai:</span>
        {m.used.length ? (
          m.used.map((t, i) => (
            <code key={i} className="rounded bg-amber-soft px-1.5 py-0.5">
              {t}
            </code>
          ))
        ) : (
          <span>tidak ada</span>
        )}
      </div>

      <ol className="space-y-2">
        {steps.map((s, i) => (
          <StepCard key={i} s={s} n={i + 1} />
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setShown(1)} className="rounded-md border border-fd-border px-3 py-1.5 text-xs font-medium hover:border-fd-primary/60">
          Ulang dari awal
        </button>
        <button
          type="button"
          disabled={shown >= rec.steps.length}
          onClick={() => setShown((v) => Math.min(v, rec.steps.length) + 1)}
          className="rounded-md bg-fd-primary px-3 py-1.5 text-xs font-medium text-fd-primary-foreground disabled:opacity-40"
        >
          Langkah berikutnya
        </button>
        <span className="ml-auto text-xs text-fd-muted-foreground">
          Tool precision {m.precision.toFixed(2)} · tool recall {m.recall.toFixed(2)} · {m.calls} panggilan tool
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Rekaman asli dari {run.model}, decoding greedy, maksimal {data.max_steps} panggilan model per tugas. Hasil cari_pedoman dipotong di tampilan ini.
      </p>
    </div>
  );
}

/** Every run side by side: how often each model used the tools it should have. */
export function AgentRunCompare() {
  const { data, error } = useJson<AgentTraces>('/data/agent-traces.json');
  if (error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!data) return <div className="h-[260px] animate-pulse rounded-xl bg-fd-muted" />;
  const tasks = data.runs[0].records;
  const cell = (runIdx: number, taskId: string) => {
    const rec = data.runs[runIdx].records.find((r) => r.id === taskId)!;
    return toolMetrics(rec.steps, rec.expected_tools);
  };
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return (
    <div className="not-prose overflow-x-auto rounded-xl border border-fd-border bg-fd-card/50">
      <table className="w-full min-w-[560px] text-xs">
        <thead>
          <tr className="border-b border-fd-border text-left">
            <th className="p-2.5 font-medium">Tugas</th>
            {data.runs.map((r) => (
              <th key={r.id} className="p-2.5 font-medium">
                {RUN_LABEL[r.id] ?? r.id}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} className="border-b border-fd-border/60 align-top">
              <td className="max-w-[220px] p-2.5">{t.task}</td>
              {data.runs.map((r, i) => {
                const m = cell(i, t.id);
                const good = m.recall === 1 && m.precision === 1;
                return (
                  <td key={r.id} className="p-2.5">
                    <span className={good ? 'text-good' : 'text-bad'}>{good ? 'Sesuai' : 'Meleset'}</span>
                    <span className="block font-mono text-[10.5px] text-fd-muted-foreground">{m.used.join(', ') || 'tanpa tool'}</span>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="font-medium">
            <td className="p-2.5">Rata-rata tool recall</td>
            {data.runs.map((r, i) => (
              <td key={r.id} className="p-2.5 font-mono">
                {mean(tasks.map((t) => cell(i, t.id).recall)).toFixed(2)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
