import Link from 'next/link';
import { PipelineMap } from '@/components/diagram/pipeline-map';

const modules = [
  {
    title: 'RAG',
    status: '14 bab',
    href: '/docs/rag',
    body: 'Dari dokumen mentah sampai jawaban yang dievaluasi: chunking, embedding, retrieval, reranking, jenis-jenis RAG, evaluasi, production.',
  },
  {
    title: 'Agents',
    status: '10 bab',
    href: '/docs/agents',
    body: 'Tool calling, loop ReAct dengan rekaman model asli, pola workflow, memori, multi-agent, MCP, evaluasi, dan keamanan.',
  },
  {
    title: 'Evaluation dan LLMOps',
    status: '9 bab',
    href: '/docs/llmops',
    body: 'Dataset evaluasi, LLM-as-judge yang dikalibrasi, gate di CI, tracing, versioning prompt, drift, biaya, dan semantic cache.',
  },
  {
    title: 'Fine-tuning',
    status: '9 bab',
    href: '/docs/finetune',
    body: 'Kapan perlu, data, LoRA dan QLoRA, training loop, evaluasi melawan retrieval, fine-tuning embedding, DPO, dan serving.',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-24 pt-16 md:pt-24">
      <section className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-fd-primary">Belajar sambil mencoba</p>
        <h1 className="mt-4 font-heading text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
          Cara kerja sistem AI, dibedah per komponen
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-fd-muted-foreground">
          Setiap bab punya diagram yang bisa dijalankan, simulator yang menghitung beneran di browser, kode yang
          membandingkan beberapa framework, dan kuis. Bahasanya Indonesia, istilah teknisnya tetap Inggris.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/docs/rag"
            className="rounded-lg bg-fd-primary px-4 py-2.5 text-sm font-medium text-fd-primary-foreground transition hover:opacity-90"
          >
            Mulai modul RAG
          </Link>
          <Link
            href="/docs/rag/chunking"
            className="rounded-lg border border-fd-border px-4 py-2.5 text-sm font-medium transition hover:bg-fd-accent"
          >
            Coba chunking playground
          </Link>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="font-heading text-xl font-semibold">Seluruh pipeline RAG dalam satu peta</h2>
        <p className="mt-2 max-w-2xl text-sm text-fd-muted-foreground">
          Klik tahap mana pun untuk melihat fungsinya, atau tekan Jalankan untuk mengikuti satu pertanyaan dari awal
          sampai jawaban.
        </p>
        <div className="mt-6">
          <PipelineMap />
        </div>
      </section>

      <section className="mt-16">
        <h2 className="font-heading text-xl font-semibold">Modul</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {modules.map((m) => {
            const inner = (
              <>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-heading text-lg font-semibold">{m.title}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                      m.href ? 'bg-amber-soft text-amber' : 'bg-fd-muted text-fd-muted-foreground'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">{m.body}</p>
              </>
            );
            return m.href ? (
              <Link
                key={m.title}
                href={m.href}
                className="rounded-xl border border-fd-border bg-fd-card p-5 transition hover:border-fd-primary/60"
              >
                {inner}
              </Link>
            ) : (
              <div key={m.title} className="rounded-xl border border-dashed border-fd-border p-5 opacity-80">
                {inner}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
