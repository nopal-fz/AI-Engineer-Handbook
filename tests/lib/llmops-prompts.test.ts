import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROMPTS } from '@/lib/llmops';

// PromptDiff shows PROMPTS without the recording, so they must match the recorder's text line for line.
describe('PROMPTS', () => {
  const recorder = readFileSync('scripts/precompute/record_llmops.py', 'utf8');
  for (const [version, text] of Object.entries(PROMPTS)) {
    it(`${version} matches record_llmops.py`, () => {
      for (const line of text.split('\n').filter(Boolean)) expect(recorder).toContain(line);
    });
  }
});
