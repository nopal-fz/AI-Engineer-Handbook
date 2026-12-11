/** Logic for the Agents module widgets: tool-argument validation, memory strategies, trajectory metrics. */

export type JsonType = 'string' | 'integer' | 'number' | 'boolean';
export type ToolSchema = {
  name: string;
  description: string;
  parameters: { type: 'object'; properties: Record<string, { type: JsonType; description?: string; enum?: string[] }>; required: string[] };
};

/** The subset of JSON Schema that function-calling APIs check before your code runs. */
export function validateArgs(schema: ToolSchema, raw: string): { ok: true; args: Record<string, unknown> } | { ok: false; errors: string[] } {
  let args: unknown;
  try {
    args = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ['bukan JSON yang valid'] };
  }
  if (typeof args !== 'object' || args === null || Array.isArray(args)) return { ok: false, errors: ['argumen harus berupa objek JSON'] };
  const obj = args as Record<string, unknown>;
  const { properties, required } = schema.parameters;
  const errors: string[] = [];
  for (const r of required) if (!(r in obj)) errors.push(`argumen wajib "${r}" tidak ada`);
  for (const [k, v] of Object.entries(obj)) {
    const p = properties[k];
    if (!p) {
      errors.push(`argumen "${k}" tidak dikenal`);
      continue;
    }
    const ok =
      p.type === 'string' ? typeof v === 'string'
      : p.type === 'boolean' ? typeof v === 'boolean'
      : p.type === 'integer' ? Number.isInteger(v)
      : typeof v === 'number' && Number.isFinite(v);
    if (!ok) errors.push(`"${k}" harus bertipe ${p.type}`);
    else if (p.enum && !p.enum.includes(v as string)) errors.push(`"${k}" harus salah satu dari: ${p.enum.join(', ')}`);
  }
  return errors.length ? { ok: false, errors } : { ok: true, args: obj };
}

export type MemoryStrategy = 'full' | 'window' | 'summary';

/**
 * Prompt tokens sent on each turn of a conversation under three memory strategies.
 * Every turn adds a user message and a reply of `perTurn` tokens in total.
 * window keeps the last `keep` turns; summary keeps the last `keep` turns plus a summary of `summary` tokens.
 */
export function memoryTokens(turns: number, opts: { system: number; perTurn: number; keep: number; summary: number }): Record<MemoryStrategy, number[]> {
  const out: Record<MemoryStrategy, number[]> = { full: [], window: [], summary: [] };
  for (let t = 1; t <= turns; t++) {
    const history = t - 1; // earlier turns carried into this request
    const kept = Math.min(history, opts.keep);
    const fresh = opts.perTurn / 2; // the new user message
    out.full.push(opts.system + history * opts.perTurn + fresh);
    out.window.push(opts.system + kept * opts.perTurn + fresh);
    out.summary.push(opts.system + kept * opts.perTurn + (history > opts.keep ? opts.summary : 0) + fresh);
  }
  return out;
}

export type TraceStep =
  | { type: 'tool_call'; name: string; arguments: Record<string, unknown>; error?: string }
  | { type: 'tool_result'; name: string; content: string }
  | { type: 'answer'; content: string }
  | { type: 'stopped'; content: string };

export type AgentRecord = { id: string; task: string; expected_tools: string[]; steps: TraceStep[] };
export type AgentRun = { id: string; model: string; prompt: string; system: string; records: AgentRecord[] };
export type AgentTraces = { max_steps: number; tools: { function: ToolSchema }[]; runs: AgentRun[] };

/** Same definitions as snippets/agents/evaluation/trajectory.py. */
export function toolMetrics(steps: TraceStep[], expected: string[]) {
  const used = steps.filter((s) => s.type === 'tool_call').map((s) => (s as { name: string }).name);
  const u = new Set(used);
  const e = new Set(expected);
  const both = [...u].filter((x) => e.has(x)).length;
  return {
    used,
    precision: u.size ? both / u.size : Number(!e.size),
    recall: e.size ? both / e.size : Number(!u.size),
    finished: steps.some((s) => s.type === 'answer'),
    calls: used.length,
  };
}
