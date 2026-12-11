import { describe, expect, it } from 'vitest';
import { activePath, ARCHITECTURES, defaultChoices } from '@/lib/rag-architectures';

const arch = (id: string) => ARCHITECTURES.find((a) => a.id === id)!;

describe('rag architectures', () => {
  it('every edge points at existing nodes and every decision node has its options wired', () => {
    for (const a of ARCHITECTURES) {
      const ids = new Set(a.nodes.map((n) => n.id));
      for (const e of a.edges) {
        expect(ids.has(e.from) && ids.has(e.to)).toBe(true);
        if (e.when) expect(a.decisions.some((d) => d.id === e.when!.decision)).toBe(true);
      }
    }
  });

  it('default choices reach an end node, or close a loop (the agent keeps searching)', () => {
    for (const a of ARCHITECTURES) {
      const path = activePath(a, defaultChoices(a));
      const last = a.nodes.find((n) => n.id === path.nodes.at(-1))!;
      const closedLoop = path.nodes.indexOf(last.id) < path.nodes.length - 1;
      expect(last.kind === 'end' || closedLoop).toBe(true);
    }
    expect(activePath(arch('agentic'), { plan: 'answer' }).nodes).toEqual(['q', 'plan', 'a']);
  });

  it('CRAG takes the abstain branch when chunks are not relevant', () => {
    expect(activePath(arch('crag'), { grade: 'no' }).nodes).toEqual(['q', 'ret', 'grade', 'abs']);
    expect(activePath(arch('crag'), { grade: 'unsure' }).nodes).toEqual(['q', 'ret', 'grade', 'more', 'gen', 'a']);
  });

  it('a loop is walked once and then stops', () => {
    const path = activePath(arch('selfrag'), { need: 'yes', sup: 'no' });
    expect(path.nodes.slice(0, 6)).toEqual(['q', 'need', 'ret', 'gen', 'sup', 'ret']);
    expect(path.edges.length).toBeLessThan(12);
  });
});
