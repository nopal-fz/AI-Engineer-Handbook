/** Shapes of the precomputed JSON files under public/data. */

export type CorpusChunk = { id: string; section: string; pages: number[]; text: string };
export type Corpus = { chunks: CorpusChunk[] };

export type EmbChunk = { id: string; section: string; pages: number[]; preview: string; vec: number[] };
export type EmbQuery = {
  id: string;
  question: string;
  style: string;
  answerable: boolean;
  gold: string[];
  vec: number[];
};
export type Embeddings = { model: string; dim: number; chunks: EmbChunk[]; queries: EmbQuery[] };

export type Variant = { kind: 'rewrite' | 'stepback' | 'hyde' | 'multi' | 'decompose'; text: string; vec: number[] };
export type QueryVariants = { note: string; queries: { id: string; variants: Variant[] }[] };

export type Rerank = { model: string; scores: Record<string, number[]> };

export const shortSection = (s: string) => s.split(' | ').pop() ?? s;
