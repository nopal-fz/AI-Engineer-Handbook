'use client';

import { useMemo, useState } from 'react';
import { clean, report } from '@/lib/cleaning';
import { chunk, stats } from '@/lib/chunkers';
import { RAW_TEXT } from '@/lib/sample-text';

const PHRASE = 'masa studi di UNESA maksimal 14 semester';

function Toggle({ label, hint, on, set }: { label: string; hint: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-fd-border bg-fd-card px-3 py-2.5">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => set(e.target.checked)}
        className="mt-0.5 size-4 accent-[var(--color-fd-primary)]"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-fd-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

function Row({ label, before, after, better }: { label: string; before: string | number; after: string | number; better: boolean }) {
  return (
    <tr className="border-b border-fd-border/60">
      <td className="py-1.5 pr-3">{label}</td>
      <td className="py-1.5 pr-3 font-mono">{before}</td>
      <td className={`py-1.5 font-mono ${better ? 'text-good' : ''}`}>{after}</td>
    </tr>
  );
}

export function CleaningPlayground() {
  const [pageNumbers, setPageNumbers] = useState(false);
  const [unwrap, setUnwrap] = useState(false);

  const cleaned = useMemo(() => clean(RAW_TEXT, { pageNumbers, unwrapLines: unwrap }), [pageNumbers, unwrap]);
  const r0 = useMemo(() => report(RAW_TEXT), []);
  const r1 = useMemo(() => report(cleaned), [cleaned]);
  const c0 = useMemo(() => stats(RAW_TEXT, chunk(RAW_TEXT, 'recursive', { size: 500, overlap: 0 })), []);
  const c1 = useMemo(() => stats(cleaned, chunk(cleaned, 'recursive', { size: 500, overlap: 0 })), [cleaned]);
  const found0 = RAW_TEXT.includes(PHRASE);
  const found1 = cleaned.includes(PHRASE);
  // Range of the answer sentence in the current text, whether or not a line break splits it.
  const from = cleaned.indexOf('masa studi di');
  const tail = 'maksimal 14 semester';
  const to = from >= 0 ? cleaned.indexOf(tail, from) + tail.length : -1;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid gap-2 sm:grid-cols-2">
        <Toggle
          label="Hapus nomor halaman"
          hint="Baris yang isinya cuma angka, sisa dari footer PDF."
          on={pageNumbers}
          set={setPageNumbers}
        />
        <Toggle
          label="Gabungkan baris yang terputus"
          hint="Baris yang berhenti di tengah kalimat disambung ke baris berikutnya, kecuali judul dan butir daftar."
          on={unwrap}
          set={setUnwrap}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-[12px] leading-relaxed">
          {from >= 0 && to > from ? (
            <>
              {cleaned.slice(0, from)}
              <mark className="rounded bg-amber-soft text-fd-foreground">{cleaned.slice(from, to)}</mark>
              {cleaned.slice(to)}
            </>
          ) : (
            cleaned
          )}
        </pre>

        <div>
          <table className="w-full text-left text-xs">
            <thead className="text-fd-muted-foreground">
              <tr className="border-b border-fd-border">
                <th className="py-1.5 pr-3 font-medium" />
                <th className="py-1.5 pr-3 font-medium">Mentah</th>
                <th className="py-1.5 font-medium">Sekarang</th>
              </tr>
            </thead>
            <tbody>
              <Row label="Baris" before={r0.lines} after={r1.lines} better={r1.lines < r0.lines} />
              <Row label="Nomor halaman" before={r0.pageNumberLines} after={r1.pageNumberLines} better={r1.pageNumberLines < r0.pageNumberLines} />
              <Row label="Baris terputus" before={r0.brokenLines} after={r1.brokenLines} better={r1.brokenLines < r0.brokenLines} />
              <Row
                label="Frasa utuh"
                before={found0 ? 'ya' : 'tidak'}
                after={found1 ? 'ya' : 'tidak'}
                better={found1 && !found0}
              />
              <Row label="Chunk (recursive 500)" before={c0.count} after={c1.count} better={c1.count < c0.count} />
            </tbody>
          </table>
          <p className="mt-3 text-xs leading-relaxed text-fd-muted-foreground">
            Yang disorot: kalimat jawaban untuk pertanyaan masa studi S-1. Selama baris PDF belum digabung, frasa
            &ldquo;{PHRASE}&rdquo; terbelah oleh pindah baris, jadi pencarian frasa persis tidak menemukannya, dan
            splitter yang memotong di <code>\n</code> bisa memisahkan kalimat itu.
          </p>
        </div>
      </div>
    </div>
  );
}
