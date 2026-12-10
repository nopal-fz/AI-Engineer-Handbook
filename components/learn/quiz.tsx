'use client';

import { useEffect, useState } from 'react';

export type QuizQuestion = {
  q: string;
  options: string[];
  answer: number;
  explain: string;
};

const storageKey = (id: string) => `aieh-quiz-${id}`;

function load(id: string): Record<number, number> {
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    return raw ? (JSON.parse(raw) as Record<number, number>) : {};
  } catch {
    return {};
  }
}

function save(id: string, picks: Record<number, number>) {
  try {
    window.localStorage.setItem(storageKey(id), JSON.stringify(picks));
  } catch {
    // Storage can be unavailable (private mode, embedded views); progress then lives only in memory.
  }
}

export function Quiz({ id, questions }: { id: string; questions: QuizQuestion[] }) {
  const [picks, setPicks] = useState<Record<number, number>>({});

  useEffect(() => {
    // Restore saved answers after mount so server and client render the same markup first.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPicks(load(id));
  }, [id]);

  const choose = (qi: number, oi: number) => {
    if (picks[qi] !== undefined) return;
    const next = { ...picks, [qi]: oi };
    setPicks(next);
    save(id, next);
  };

  const reset = () => {
    setPicks({});
    save(id, {});
  };

  const answered = Object.keys(picks).length;
  const correct = questions.filter((q, i) => picks[i] === q.answer).length;

  return (
    <div className="not-prose space-y-4">
      {questions.map((q, qi) => {
        const pick = picks[qi];
        const done = pick !== undefined;
        return (
          <fieldset key={qi} className="rounded-xl border border-fd-border bg-fd-card p-4">
            <legend className="sr-only">Soal {qi + 1}</legend>
            <p className="text-[15px] font-medium leading-snug">
              <span className="mr-2 font-mono text-xs text-fd-muted-foreground">{qi + 1}.</span>
              {q.q}
            </p>
            <div className="mt-3 grid gap-2">
              {q.options.map((opt, oi) => {
                const isAnswer = oi === q.answer;
                const isPick = oi === pick;
                let tone = 'border-fd-border hover:border-fd-primary/60';
                if (done && isAnswer) tone = 'border-good bg-good/10';
                else if (done && isPick) tone = 'border-bad bg-bad/10';
                else if (done) tone = 'border-fd-border opacity-60';
                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={done}
                    onClick={() => choose(qi, oi)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${tone}`}
                  >
                    <span className="mr-2 font-mono text-xs text-fd-muted-foreground">
                      {String.fromCharCode(65 + oi)}
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>
            {done && (
              <p className="mt-3 border-l-2 border-fd-primary pl-3 text-sm leading-relaxed text-fd-muted-foreground">
                <span className={`font-semibold ${pick === q.answer ? 'text-good' : 'text-bad'}`}>
                  {pick === q.answer ? 'Benar.' : 'Belum tepat.'}
                </span>{' '}
                {q.explain}
              </p>
            )}
          </fieldset>
        );
      })}
      <div className="flex items-center justify-between rounded-lg bg-fd-muted px-4 py-3 text-sm">
        <span>
          Skor: <span className="font-semibold">{correct}</span> dari {questions.length}
          {answered < questions.length && (
            <span className="text-fd-muted-foreground"> · {questions.length - answered} soal belum dijawab</span>
          )}
        </span>
        <button type="button" onClick={reset} className="text-xs text-fd-primary underline-offset-2 hover:underline">
          Ulangi kuis
        </button>
      </div>
    </div>
  );
}
