import { describe, expect, it } from 'vitest';
import { activationMemory, dpoLoss, loraParams, MODELS, trainingMemory } from '@/lib/finetune';

const qwen05 = MODELS[0];

describe('finetune formulas', () => {
  it('LoRA on attention projections of Qwen2.5-0.5B with r=8', () => {
    // per layer: q 8*(896+896) + k 8*(896+128) + v 8*(896+128) + o 8*(896+896) = 45 056; times 24 layers
    expect(loraParams(qwen05, 8, ['q_proj', 'k_proj', 'v_proj', 'o_proj'])).toBe(1_081_344);
    expect(loraParams(qwen05, 16, ['q_proj', 'v_proj'])).toBe(24 * 16 * (1792 + 1024));
  });

  it('memory: full fine-tuning is about 16 bytes per parameter; QLoRA shrinks the frozen weights', () => {
    const full = trainingMemory(7.62e9, 7.62e9, 'full');
    expect(full.total).toBeCloseTo(7.62e9 * 16);
    const lora = trainingMemory(7.62e9, 20e6, 'lora');
    const qlora = trainingMemory(7.62e9, 20e6, 'qlora');
    expect(lora.total).toBeLessThan(full.total / 7);
    expect(qlora.weights).toBeLessThan(lora.weights / 3);
  });

  it('activations grow with sequence length; checkpointing cuts them', () => {
    const a = activationMemory(qwen05, 512, 8, false);
    expect(activationMemory(qwen05, 1024, 8, false)).toBeGreaterThan(2 * a);
    expect(activationMemory(qwen05, 512, 8, true)).toBeLessThan(a / 5);
  });

  it('DPO loss is log 2 when policy equals reference, and falls as the chosen answer gains', () => {
    expect(dpoLoss(-10, -12, -10, -12, 0.1).loss).toBeCloseTo(Math.log(2));
    const better = dpoLoss(-8, -14, -10, -12, 0.1);
    expect(better.margin).toBeCloseTo(0.4);
    expect(better.loss).toBeLessThan(Math.log(2));
    expect(dpoLoss(-14, -8, -10, -12, 0.1).loss).toBeGreaterThan(Math.log(2));
  });
});
