'use client';

import { useMemo, useState } from 'react';
import { bm25Scores, buildBm25 } from '@/lib/bm25';
import { rankOf, rrfScores } from '@/lib/fusion';
import { cosine } from '@/lib/vector';
import { useJson } from '@/lib/use-json';
import { shortSection, type Corpus, type Embeddings } from '@/lib/handbook-data';

type TemplateId = 'strict' | 'no_abstain' | 'closed_book';
type Generations = {
  model: string;
  top_k: number;
  templates: Record<TemplateId, string>;
  records: {
    id: string;
    question: string;
    answerable: boolean;
    gold: string[];
    context_ids: string[];
    outputs: Record<TemplateId, string>;
  }[];
};

const TEMPLATE_LABEL: Record<TemplateId, string> = {
  strict: 'Ketat: hanya dari konteks, wajib sitasi, boleh menolak',
  no_abstain: 'Pakai konteks, tanpa izin menolak',
  closed_book: 'Tanpa konteks sama sekali',
};

const NOT_FOUND = 'tidak ditemukan di pedoman';

function checks(answer: string, nChunks: number) {
  const cited = [...new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  return {
    abstained: answer.toLowerCase().includes(NOT_FOUND),
    cited,
    invalid: cited.filter((n) => n < 1 || n > nChunks),
  };
}

export function PromptBuilder() {
  const emb = useJson<Embeddings>('/data/embeddings.json');
  const corpus = useJson<Corpus>('/data/corpus.json');
  const gen = useJson<Generations>('/data/generations.json');
  const [qid, setQid] = useState('a08');
  const [template, setTemplate] = useState<TemplateId>('strict');
  const [picked, setPicked] = useState<string[] | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);

  const index = useMemo(() => (corpus.data ? buildBm25(corpus.data.chunks.map((c) => c.text)) : null), [corpus.data]);

  if (emb.error || corpus.error || gen.error) return <p className="text-sm text-bad">Data gagal dimuat.</p>;
  if (!emb.data || !corpus.data || !gen.data || !index) return <div className="h-[520px] animate-pulse rounded-xl bg-fd-muted" />;

  const record = gen.data.records.find((r) => r.id === qid) ?? gen.data.records[0];
  const q = emb.data.queries.find((x) => x.id === record.id)!;
  const chunks = corpus.data.chunks;
  const n = chunks.length;
  const candidates = rankOf(
    rrfScores([rankOf(emb.data.chunks.map((c) => cosine(q.vec, c.vec))), rankOf(bm25Scores(index, q.question))], n, 60),
  ).slice(0, 5);
  const selected = picked ?? record.context_ids;
  const contextChunks = candidates.filter((i) => selected.includes(chunks[i].id));
  const context = contextChunks
    .map((i, k) => `[${k + 1}] (${chunks[i].section}, hlm. ${chunks[i].pages[0]})\n${chunks[i].text}`)
    .join('\n\n');
  const prompt = gen.data.templates[template].replace('{context}', context).replace('{question}', record.question);
  const matchesRecording =
    template === 'closed_book' ||
    (contextChunks.length === record.context_ids.length &&
      contextChunks.every((i, k) => chunks[i].id === record.context_ids[k]));
  const output = record.outputs[template];
  const c = checks(output, contextChunks.length);

  const countTokens = async () => {
    setCounting(true);
    try {
      const [{ Tiktoken }, ranks] = await Promise.all([
        import('js-tiktoken/lite'),
        import('js-tiktoken/ranks/o200k_base').then((m) => m.default),
      ]);
      setTokens(new Tiktoken(ranks).encode(prompt).length);
    } finally {
      setCounting(false);
    }
  };

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          <span className="font-medium">Pertanyaan</span>
          <select
            value={record.id}
            onChange={(e) => {
              setQid(e.target.value);
              setPicked(null);
              setTokens(null);
            }}
            className="mt-1 w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
          >
            {gen.data.records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.answerable ? '' : '(tidak ada di pedoman) '}
                {r.question}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          <span className="font-medium">Template prompt</span>
          <select
            value={template}
            onChange={(e) => {
              setTemplate(e.target.value as TemplateId);
              setTokens(null);
            }}
            className="mt-1 w-full rounded-md border border-fd-border bg-fd-background px-2 py-1.5 text-sm"
          >
            {(Object.keys(TEMPLATE_LABEL) as TemplateId[]).map((t) => (
              <option key={t} value={t}>
                {TEMPLATE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {template !== 'closed_book' && (
        <fieldset>
          <legend className="text-xs font-medium">Chunk yang dimasukkan (5 teratas retrieval hybrid)</legend>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {candidates.map((i, rank) => {
              const on = selected.includes(chunks[i].id);
              const gold = record.gold.includes(chunks[i].section);
              return (
                <label
                  key={i}
                  className={`flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs ${on ? 'border-fd-primary/60 bg-fd-card' : 'border-fd-border opacity-70'}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      const next = on ? selected.filter((id) => id !== chunks[i].id) : [...selected, chunks[i].id];
                      setPicked(next);
                      setTokens(null);
                    }}
                    className="mt-0.5 accent-[var(--color-fd-primary)]"
                  />
                  <span className="min-w-0">
                    <span className="font-medium">
                      #{rank + 1} {shortSection(chunks[i].section)}
                    </span>
                    {gold && <span className="ml-1.5 text-good">berisi jawaban</span>}
                    <span className="block text-[11px] text-fd-muted-foreground">
                      hlm. {chunks[i].pages[0]} · {chunks[i].text.length} karakter
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium">Prompt yang dikirim</span>
            <span className="flex items-center gap-2 text-fd-muted-foreground">
              {prompt.length} karakter
              {tokens !== null ? (
                <span className="font-mono text-fd-foreground">· {tokens} token</span>
              ) : (
                <button type="button" onClick={countTokens} disabled={counting} className="text-fd-primary hover:underline">
                  {counting ? 'menghitung...' : 'hitung token'}
                </button>
              )}
            </span>
          </div>
          <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-[11.5px] leading-relaxed">
            {prompt}
          </pre>
          {tokens !== null && (
            <p className="mt-1 text-[11px] text-fd-muted-foreground">
              Dihitung dengan tokenizer o200k (keluarga GPT-4o). Model lain memakai tokenizer berbeda, jadi angkanya bisa
              berbeda.
            </p>
          )}
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium">Jawaban {gen.data.model.split('/').pop()}</p>
          {matchesRecording ? (
            <>
              <div className="rounded-lg border border-fd-border bg-fd-background p-3 text-sm leading-relaxed whitespace-pre-wrap">
                {output}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                {c.abstained && <span className="rounded bg-good/15 px-1.5 py-0.5 text-good">menolak menjawab</span>}
                {!c.abstained && !record.answerable && (
                  <span className="rounded bg-bad/15 px-1.5 py-0.5 text-bad">menjawab padahal tidak ada di pedoman</span>
                )}
                {c.cited.length > 0 && (
                  <span className="rounded bg-fd-muted px-1.5 py-0.5">sitasi {c.cited.map((x) => `[${x}]`).join(' ')}</span>
                )}
                {template === 'strict' && !c.abstained && c.cited.length === 0 && (
                  <span className="rounded bg-bad/15 px-1.5 py-0.5 text-bad">tidak menyitasi</span>
                )}
                {c.invalid.length > 0 && (
                  <span className="rounded bg-bad/15 px-1.5 py-0.5 text-bad">nomor sitasi tidak ada: {c.invalid.join(', ')}</span>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-fd-border p-3 text-sm text-fd-muted-foreground">
              Jawaban direkam untuk {gen.data.top_k} chunk teratas. Kembalikan centangnya ke #1 sampai #{gen.data.top_k}{' '}
              untuk melihat jawabannya. Prompt di kiri tetap menunjukkan apa yang akan dikirim.
            </p>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-fd-muted-foreground">
            Direkam sekali di GitHub Actions dengan decoding greedy, jadi hasilnya selalu sama. Ini model kecil (1,5 miliar
            parameter); model yang lebih besar biasanya lebih patuh pada instruksi.
          </p>
        </div>
      </div>
    </div>
  );
}
