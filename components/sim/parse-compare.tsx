'use client';

import { useState } from 'react';
import data from '@/lib/parse-compare.json';

type ParserId = 'pymupdf' | 'pdfplumber' | 'pymupdf4llm' | 'table';

const PARSERS: { id: ParserId; label: string; call: string; note: string }[] = [
  {
    id: 'pymupdf',
    label: 'PyMuPDF',
    call: 'page.get_text()',
    note: 'Cepat dan urutannya mengikuti blok teks di PDF. Judul "D. Beban dan Masa Studi" terbelah jadi dua baris, dan nomor halaman cetak ikut terbaca.',
  },
  {
    id: 'pdfplumber',
    label: 'pdfplumber',
    call: 'page.extract_text()',
    note: 'Membaca per baris visual dari kiri ke kanan. Di halaman tabel, isi kolom yang berbeda tercampur dalam satu baris.',
  },
  {
    id: 'pymupdf4llm',
    label: 'pymupdf4llm',
    call: 'to_markdown(pdf, pages=[i])',
    note: 'Menghasilkan Markdown: judul jadi #, daftar jadi -, tabel jadi tabel Markdown yang barisnya utuh.',
  },
  {
    id: 'table',
    label: 'pdfplumber tabel',
    call: 'page.extract_tables()',
    note: 'Khusus tabel: setiap sel dipisah. Baris header yang tersusun bertingkat jadi beberapa baris berisi potongan judul kolom.',
  },
];

export function ParseCompare() {
  const [pageIdx, setPageIdx] = useState(1);
  const [parser, setParser] = useState<ParserId>('pymupdf');
  const page = data.pages[pageIdx];
  const info = PARSERS.find((p) => p.id === parser)!;
  const tableAvailable = page.table !== null;
  const active = parser === 'table' && !tableAvailable ? 'pymupdf' : parser;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-fd-muted-foreground">Halaman PDF:</span>
        {data.pages.map((p, i) => (
          <button
            key={p.page}
            type="button"
            onClick={() => setPageIdx(i)}
            aria-pressed={i === pageIdx}
            className={`rounded-md border px-3 py-1.5 text-xs ${
              i === pageIdx ? 'border-fd-primary bg-amber-soft' : 'border-fd-border hover:border-fd-primary/60'
            }`}
          >
            {p.page} · {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <figure className="overflow-hidden rounded-lg border border-fd-border bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={page.image}
            alt={`Halaman ${page.page} pedoman sebagaimana tercetak`}
            className="max-h-[520px] w-full object-contain object-top"
          />
          <figcaption className="border-t border-fd-border bg-fd-card px-3 py-2 text-[11px] text-fd-muted-foreground">
            Halaman asli
          </figcaption>
        </figure>

        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Parser">
            {PARSERS.map((p) => {
              const disabled = p.id === 'table' && !tableAvailable;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active === p.id}
                  disabled={disabled}
                  onClick={() => setParser(p.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs transition disabled:opacity-40 ${
                    active === p.id
                      ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                      : 'border-fd-border hover:border-fd-primary/60'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 font-mono text-[11px] text-fd-muted-foreground">{info.call}</p>
          <div className="mt-2 max-h-[430px] min-h-0 flex-1 overflow-auto rounded-lg border border-fd-border bg-fd-background p-3">
            {active === 'table' && page.table ? (
              <table className="w-full border-collapse font-mono text-[11px]">
                <tbody>
                  {page.table.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className={`whitespace-pre-wrap border border-fd-border px-1.5 py-1 align-top ${
                            cell === '' ? 'bg-fd-muted/60' : ''
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <pre className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed">
                {page.outputs[active as Exclude<ParserId, 'table'>]}
              </pre>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">{info.note}</p>
        </div>
      </div>
      <p className="text-[11px] text-fd-muted-foreground">
        Output dipotong di 2.200 karakter. Dihasilkan oleh <code>scripts/precompute/parse_compare.py</code> dari PDF
        aslinya.
      </p>
    </div>
  );
}
