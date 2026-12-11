import { describe, expect, it } from 'vitest';
import { memoryTokens, toolMetrics, validateArgs, type ToolSchema } from '@/lib/agent';

const schema: ToolSchema = {
  name: 'sisa_semester',
  description: '',
  parameters: {
    type: 'object',
    properties: { semester_sekarang: { type: 'integer' }, jenjang: { type: 'string', enum: ['S-1', 'S-2'] } },
    required: ['semester_sekarang'],
  },
};

describe('validateArgs', () => {
  it('accepts valid arguments and reports each kind of mistake', () => {
    expect(validateArgs(schema, '{"semester_sekarang": 9}').ok).toBe(true);
    const errs = (raw: string) => {
      const r = validateArgs(schema, raw);
      return r.ok ? [] : r.errors;
    };
    expect(errs('{semester: 9}')).toEqual(['bukan JSON yang valid']);
    expect(errs('[9]')).toEqual(['argumen harus berupa objek JSON']);
    expect(errs('{}')).toEqual(['argumen wajib "semester_sekarang" tidak ada']);
    expect(errs('{"semester_sekarang": "9"}')).toEqual(['"semester_sekarang" harus bertipe integer']);
    expect(errs('{"semester_sekarang": 9.5}')).toEqual(['"semester_sekarang" harus bertipe integer']);
    expect(errs('{"semester_sekarang": 9, "jenjang": "D-3"}')).toEqual(['"jenjang" harus salah satu dari: S-1, S-2']);
    expect(errs('{"semester_sekarang": 9, "nim": 1}')).toEqual(['argumen "nim" tidak dikenal']);
  });
});

describe('memoryTokens', () => {
  it('full history grows linearly; window and summary flatten after keep turns', () => {
    const m = memoryTokens(10, { system: 100, perTurn: 200, keep: 3, summary: 150 });
    expect(m.full[0]).toBe(200);
    expect(m.full[9]).toBe(100 + 9 * 200 + 100);
    expect(m.window[9]).toBe(100 + 3 * 200 + 100);
    expect(m.summary[3]).toBe(m.window[3]);
    expect(m.summary[4]).toBe(m.window[4] + 150);
    expect(m.window[5]).toBe(m.window[9]);
  });
});

describe('toolMetrics', () => {
  it('matches the Python trajectory metrics', () => {
    const steps = [
      { type: 'tool_call' as const, name: 'kalkulator', arguments: {} },
      { type: 'tool_result' as const, name: 'kalkulator', content: '129' },
      { type: 'answer' as const, content: '129' },
    ];
    expect(toolMetrics(steps, ['kalkulator'])).toMatchObject({ precision: 1, recall: 1, finished: true, calls: 1 });
    expect(toolMetrics([{ type: 'answer', content: 'x' }], ['cari_pedoman'])).toMatchObject({ precision: 0, recall: 0 });
    expect(toolMetrics([{ type: 'answer', content: 'halo' }], [])).toMatchObject({ precision: 1, recall: 1 });
  });
});
