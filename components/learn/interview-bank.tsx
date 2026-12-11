'use client';

import { useEffect, useMemo, useState } from 'react';
import { INTERVIEW_BANKS, type InterviewQuestion } from '@/lib/interview-questions';

const KEY = 'aieh-interview-known';

function loadKnown(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function saveKnown(ids: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Without storage, progress lasts until the page is closed.
  }
}

export function InterviewBank({ bank = 'rag' }: { bank?: keyof typeof INTERVIEW_BANKS }) {
  const INTERVIEW_QUESTIONS = INTERVIEW_BANKS[bank];
  const [topic, setTopic] = useState<string>('Semua');
  const [open, setOpen] = useState<string | null>(null);
  const [known, setKnown] = useState<string[]>([]);
  const [practice, setPractice] = useState<InterviewQuestion | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKnown(loadKnown());
  }, []);

  const topics = useMemo(() => ['Semua', ...new Set(INTERVIEW_QUESTIONS.map((q) => q.topic))], [INTERVIEW_QUESTIONS]);
  const list = INTERVIEW_QUESTIONS.filter((q) => topic === 'Semua' || q.topic === topic);

  const toggleKnown = (id: string) => {
    const next = known.includes(id) ? known.filter((x) => x !== id) : [...known, id];
    setKnown(next);
    saveKnown(next);
  };

  const drawRandom = () => {
    const pool = list.filter((q) => !known.includes(q.id));
    const from = pool.length ? pool : list;
    setPractice(from[Math.floor(Math.random() * from.length)]);
    setRevealed(false);
  };

  return (
    <div className="not-prose space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {topics.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            aria-pressed={t === topic}
            className={`rounded-md border px-2.5 py-1 text-xs ${t === topic ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground' : 'border-fd-border hover:border-fd-primary/60'}`}
          >
            {t}
          </button>
        ))}
        <span className="ml-auto text-xs text-fd-muted-foreground">
          Paham: {INTERVIEW_QUESTIONS.filter((q) => known.includes(q.id)).length} dari {INTERVIEW_QUESTIONS.length}
        </span>
      </div>

      <div className="rounded-xl border border-fd-primary/40 bg-amber-soft/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Latihan acak</p>
          <button type="button" onClick={drawRandom} className="rounded-md bg-fd-primary px-3 py-1.5 text-xs font-medium text-fd-primary-foreground">
            {practice ? 'Pertanyaan lain' : 'Ambil pertanyaan'}
          </button>
        </div>
        {practice ? (
          <div className="mt-3">
            <p className="text-[15px] font-medium">{practice.q}</p>
            <p className="mt-1 text-xs text-fd-muted-foreground">Jawab dengan suara dulu, lalu buka kerangka jawabannya.</p>
            {revealed ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                {practice.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <button type="button" onClick={() => setRevealed(true)} className="mt-2 text-xs text-fd-primary hover:underline">
                Buka kerangka jawaban
              </button>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs text-fd-muted-foreground">Mengambil dari pertanyaan yang belum ditandai paham, sesuai topik terpilih.</p>
        )}
      </div>

      <ul className="space-y-2">
        {list.map((q) => {
          const isOpen = open === q.id;
          const isKnown = known.includes(q.id);
          return (
            <li key={q.id} className="rounded-lg border border-fd-border bg-fd-card">
              <div className="flex items-start gap-3 px-4 py-3">
                <button type="button" onClick={() => setOpen(isOpen ? null : q.id)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left">
                  <span className="block text-[11px] text-fd-muted-foreground">
                    {q.topic} · {q.level}
                  </span>
                  <span className="block text-sm font-medium">{q.q}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleKnown(q.id)}
                  aria-pressed={isKnown}
                  className={`shrink-0 rounded-md border px-2 py-1 text-[11px] ${isKnown ? 'border-good bg-good/15 text-good' : 'border-fd-border text-fd-muted-foreground'}`}
                >
                  {isKnown ? 'Paham' : 'Tandai paham'}
                </button>
              </div>
              {isOpen && (
                <div className="border-t border-fd-border px-4 py-3">
                  <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
                    {q.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  {q.chapter && (
                    <a href={q.chapter} className="mt-2 inline-block text-xs text-fd-primary hover:underline">
                      Baca babnya
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
