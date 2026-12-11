/** Formulas for the Fine-tuning widgets: LoRA parameter counts, rough training memory, DPO loss. */

export type ModelConfig = { name: string; params: number; hidden: number; layers: number; heads: number; kvHeads: number; headDim: number; intermediate: number };

// Values from each model's config.json on the Hugging Face Hub.
export const MODELS: ModelConfig[] = [
  { name: 'Qwen2.5-0.5B', params: 0.494e9, hidden: 896, layers: 24, heads: 14, kvHeads: 2, headDim: 64, intermediate: 4864 },
  { name: 'Qwen2.5-1.5B', params: 1.54e9, hidden: 1536, layers: 28, heads: 12, kvHeads: 2, headDim: 128, intermediate: 8960 },
  { name: 'Qwen2.5-7B', params: 7.62e9, hidden: 3584, layers: 28, heads: 28, kvHeads: 4, headDim: 128, intermediate: 18944 },
  { name: 'Llama-3.1-8B', params: 8.03e9, hidden: 4096, layers: 32, heads: 32, kvHeads: 8, headDim: 128, intermediate: 14336 },
];

export type Target = 'q_proj' | 'k_proj' | 'v_proj' | 'o_proj' | 'gate_proj' | 'up_proj' | 'down_proj';
export const TARGETS: Target[] = ['q_proj', 'k_proj', 'v_proj', 'o_proj', 'gate_proj', 'up_proj', 'down_proj'];

/** Input and output size of each linear layer in one decoder block. */
export function shapes(m: ModelConfig): Record<Target, [number, number]> {
  const q = m.heads * m.headDim;
  const kv = m.kvHeads * m.headDim;
  return {
    q_proj: [m.hidden, q],
    k_proj: [m.hidden, kv],
    v_proj: [m.hidden, kv],
    o_proj: [q, m.hidden],
    gate_proj: [m.hidden, m.intermediate],
    up_proj: [m.hidden, m.intermediate],
    down_proj: [m.intermediate, m.hidden],
  };
}

/** LoRA adds A (r x in) and B (out x r) to every targeted layer: r * (in + out) parameters each. */
export function loraParams(m: ModelConfig, r: number, targets: Target[]): number {
  const s = shapes(m);
  return m.layers * targets.reduce((sum, t) => sum + r * (s[t][0] + s[t][1]), 0);
}

export type Method = 'full' | 'lora' | 'qlora';

/**
 * Rough GPU memory for training, in bytes, without activations.
 * full: bf16 weights and gradients plus fp32 master weights and two Adam moments (2 + 2 + 12 = 16 bytes per parameter).
 * lora: frozen bf16 weights (2 bytes) plus 16 bytes per trainable adapter parameter.
 * qlora: frozen 4-bit NF4 weights (about 0.5 byte plus quantization constants, taken as 0.55) plus the adapter.
 */
export function trainingMemory(totalParams: number, trainable: number, method: Method): { weights: number; trainState: number; total: number } {
  const weights = method === 'full' ? totalParams * 2 : method === 'lora' ? totalParams * 2 : totalParams * 0.55;
  const trainState = method === 'full' ? totalParams * 14 : trainable * 16;
  return { weights, trainState, total: weights + trainState };
}

/** Activation memory per layer from Korthikanti et al. (2022), bf16, no recomputation: s*b*h*(34 + 5*a*s/h) bytes. */
export function activationMemory(m: ModelConfig, seq: number, batch: number, checkpointing: boolean): number {
  const perLayer = seq * batch * m.hidden * (34 + (5 * m.heads * seq) / m.hidden);
  // With gradient checkpointing only each layer's input is kept (2 bytes per value), plus one layer recomputed.
  return checkpointing ? m.layers * seq * batch * m.hidden * 2 + perLayer : m.layers * perLayer;
}

const logSigmoid = (x: number) => (x >= 0 ? -Math.log1p(Math.exp(-x)) : x - Math.log1p(Math.exp(x)));

/** DPO loss for one preference pair (Rafailov et al., 2023). Inputs are summed log-probabilities of each response. */
export function dpoLoss(policyChosen: number, policyRejected: number, refChosen: number, refRejected: number, beta: number) {
  const margin = beta * (policyChosen - refChosen - (policyRejected - refRejected));
  return { margin, loss: -logSigmoid(margin), prefChosen: 1 / (1 + Math.exp(-margin)) };
}

export const gb = (bytes: number) => bytes / 1024 ** 3;

export type Prediction = { id: string; raw: string; pred: string; correct: boolean };
export type LoraRun = {
  tag: string;
  lr: number;
  epochs: number;
  batch: number;
  train_size: number;
  val_size: number;
  steps: number;
  train_seconds: number;
  hardware?: string;
  trainable_params: number;
  total_params: number;
  log: { step: number[]; train_loss: number[]; val_step: number[]; val_loss: number[] };
  tuned: Prediction[];
};
export type EmbedHit = { id: string; top1: string; hit1: boolean; hit3: boolean };
export type FinetuneData = {
  model: string;
  embedder: string;
  lora: { r: number; lora_alpha: number; lora_dropout: number; target_modules: string[] };
  sections: string[];
  prompt_example: string;
  golden: { id: string; question: string; gold: string[]; answerable: boolean; style: string }[];
  base: Prediction[];
  runs: Record<string, LoraRun>;
  embed: { pairs: number; epochs: number; train_seconds: number; loss: number[]; before: EmbedHit[]; after: EmbedHit[] };
};

/** Moving average for a noisy per-step loss curve. */
export function smooth(xs: number[], window: number): number[] {
  return xs.map((_, i) => {
    const a = xs.slice(Math.max(0, i - window + 1), i + 1);
    return a.reduce((s, x) => s + x, 0) / a.length;
  });
}
