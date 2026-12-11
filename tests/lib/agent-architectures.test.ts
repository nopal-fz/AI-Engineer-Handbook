import { describe, expect, it } from 'vitest';
import { MULTI_AGENT_PATTERNS, WORKFLOW_PATTERNS } from '@/lib/agent-architectures';
import { activePath, defaultChoices } from '@/lib/rag-architectures';

const all = [...WORKFLOW_PATTERNS, ...MULTI_AGENT_PATTERNS];
const pattern = (id: string) => all.find((a) => a.id === id)!;

describe('agent patterns', () => {
  it('edges point at existing nodes, decisions are wired, nodes fit the 760x250 canvas', () => {
    for (const a of all) {
      const ids = new Set(a.nodes.map((n) => n.id));
      expect(ids.size).toBe(a.nodes.length);
      for (const e of a.edges) {
        expect(ids.has(e.from) && ids.has(e.to)).toBe(true);
        if (e.when) expect(a.decisions.some((d) => d.id === e.when!.decision)).toBe(true);
      }
      for (const d of a.decisions) for (const o of d.options) expect(a.edges.some((e) => e.when?.value === o.value)).toBe(true);
      for (const n of a.nodes) expect(n.x >= 58 && n.x <= 702 && n.y >= 30 && n.y <= 220).toBe(true);
    }
  });

  it('parallel branches all light up', () => {
    const path = activePath(pattern('parallel'), {});
    expect(new Set(path.nodes)).toEqual(new Set(['in', 'p1', 'p2', 'p3', 'agg', 'out']));
    expect(path.edges).toHaveLength(7);
    expect(activePath(pattern('orchestrator'), {}).nodes.at(-1)).toBe('out');
  });

  it('default choices reach an end or close the agent loop; loops stop after one pass', () => {
    for (const a of all) {
      const path = activePath(a, defaultChoices(a));
      const reachesEnd = path.nodes.some((id) => a.nodes.find((n) => n.id === id)!.kind === 'end');
      const closedLoop = new Set(path.nodes).size < path.nodes.length && a.id === 'agent';
      expect(reachesEnd || closedLoop).toBe(true);
    }
    expect(activePath(pattern('evaluator'), { ev: 'fail' }).nodes).toEqual(['in', 'gen', 'ev', 'gen']);
    expect(activePath(pattern('agent'), { plan: 'tool' }).nodes).toEqual(['in', 'plan', 'tool', 'obs', 'plan']);
    expect(activePath(pattern('routing'), { cls: 'keuangan' }).nodes).toEqual(['in', 'cls', 'b', 'out']);
  });
});
