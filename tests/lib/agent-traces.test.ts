import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toolMetrics, type AgentTraces } from '@/lib/agent';

// Claims in the Agents chapters are read from this recording; if it is re-recorded, these tests flag the prose to recheck.
const data = JSON.parse(readFileSync('public/data/agent-traces.json', 'utf-8')) as AgentTraces;
const run = (id: string) => data.runs.find((r) => r.id === id)!;
const rec = (runId: string, task: string) => run(runId).records.find((r) => r.id === task)!;
const answer = (runId: string, task: string) => (rec(runId, task).steps.at(-1) as { content: string }).content;
const used = (runId: string, task: string) => toolMetrics(rec(runId, task).steps, rec(runId, task).expected_tools).used;

describe('agent recording', () => {
  it('has the three runs and six tasks the chapters describe', () => {
    expect(data.runs.map((r) => r.id)).toEqual(['1.5b-biasa', '1.5b-ketat', '3b-ketat']);
    for (const r of data.runs) expect(r.records.map((x) => x.id)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6']);
  });

  it('1.5B never calls the search tool; both 1.5B runs use the calculator only for t6', () => {
    for (const id of ['1.5b-biasa', '1.5b-ketat'])
      for (const t of ['t1', 't2', 't3', 't4', 't5', 't6']) expect(used(id, t)).toEqual(t === 't6' ? ['kalkulator'] : []);
  });

  it('3B searches on t3 and t4, calls the calculator with empty arguments on t1 and t2', () => {
    expect(used('3b-ketat', 't3')).toEqual(['cari_pedoman']);
    expect(used('3b-ketat', 't4')).toEqual(['cari_pedoman']);
    const t2 = rec('3b-ketat', 't2').steps.filter((s) => s.type === 'tool_call');
    expect(t2.map((s) => (s as { arguments: object }).arguments)).toEqual([{}, { ekspresi: '24 / 20' }]);
    expect(answer('3b-ketat', 't1')).toContain('8 semester');
    expect(answer('3b-ketat', 't4')).toContain('S.Pd.');
  });
});
