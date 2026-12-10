'use client';

import { useMemo, useState } from 'react';
import { chunk, endsCleanly, mixesSections, stats, type Chunk, type Strategy } from '@/lib/chunkers';
import { SAMPLE_SOURCE, SAMPLE_TEXT } from '@/lib/sample-text';

const STRATEGIES: { id: Strategy; label: string; hint: string }[] = [
  { id: 'fixed', label: 'Fixed size', hint: 'Potong tiap N karakter, tanpa peduli kalimat atau bagian.' },
  {
    id: 'recursive',
    label: 'Recursive',
    hint: 'Coba potong di paragraf, lalu baris, lalu kalimat, lalu kata, sampai ukurannya muat.',
  },
  { id: 'sentence', label: 'Per kalimat', hint: 'Kumpulkan kalimat utuh sampai mendekati ukuran maksimum.' },
  {
    id: 'structure',
    label: 'Structure-aware',
    hint: 'Satu chunk per bagian dokumen (judul seperti "D. Beban dan Masa Studi"); bagian yang terlalu panjang dipecah lagi.',
  },
];

// Alpha fills that read on both the light and the dark page.
const HUES = [
  'rgba(240, 179, 90, 0.30)',
  'rgba(110, 150, 255, 0.28)',
  'rgba(111, 207, 151, 0.28)',
  'rgba(240, 138, 138, 0.28)',
  'rgba(186, 140, 255, 0.28)',
];
const hue = (i: number) => HUES[i % HUES.length];

type Segment = { start: number; end: number; owners: number[] };

function segments(text: string, chunks: Chunk[]): Segment[] {
  const cuts = new Set<number>([0, text.length]);
  for (const c of chunks) {
    cuts.add(c.start);
    cuts.add(c.end);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const out: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    const owners: number[] = [];
    chunks.forEach((c, ci) => {
      if (c.start <= start && c.end >= end) owners.push(ci);
    });
    out.push({ start, end, owners });
  }
  return out;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
  note,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  note?: string;
}) {
  return (
    <label className={`block ${disabled ? 'opacity-50' : ''}`}>
      <span className="flex items-baseline justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-fd-muted-foreground">{value} karakter</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-fd-primary)]"
      />
      {note && <span className="mt-1 block text-[11px] text-fd-muted-foreground">{note}</span>}
    </label>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'bad' | 'good' }) {
  return (
    <div className="rounded-lg border border-fd-border bg-fd-card px-3 py-2">
      <p className="text-[11px] leading-tight text-fd-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-mono text-lg font-semibold ${
          tone === 'bad' ? 'text-bad' : tone === 'good' ? 'text-good' : ''
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export function ChunkingPlayground() {
  const [strategy, setStrategy] = useState<Strategy>('fixed');
  const [size, setSize] = useState(500);
  const [overlap, setOverlap] = useState(50);
  const [custom, setCustom] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  const text = custom ?? SAMPLE_TEXT;
  const chunks = useMemo(() => chunk(text, strategy, { size, overlap }), [text, strategy, size, overlap]);
  const s = useMemo(() => stats(text, chunks), [text, chunks]);
  const segs = useMemo(() => segments(text, chunks), [text, chunks]);
  const comparison = useMemo(
    () => STRATEGIES.map((st) => ({ ...st, s: stats(text, chunk(text, st.id, { size, overlap })) })),
    [text, size, overlap],
  );

  const current = Math.min(active, Math.max(chunks.length - 1, 0));
  const focus = hovered ?? current;
  const sel = chunks[current];
  const info = STRATEGIES.find((x) => x.id === strategy)!;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Strategi chunking">
        {STRATEGIES.map((st) => (
          <button
            key={st.id}
            type="button"
            role="radio"
            aria-checked={strategy === st.id}
            onClick={() => {
              setStrategy(st.id);
              setActive(0);
            }}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              strategy === st.id
                ? 'border-fd-primary bg-fd-primary text-fd-primary-foreground'
                : 'border-fd-border hover:border-fd-primary/60'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-fd-muted-foreground">{info.hint}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Ukuran maksimum chunk"
          value={size}
          min={100}
          max={1500}
          step={50}
          onChange={(v) => {
            setSize(v);
            setOverlap((o) => Math.min(o, v - 50));
          }}
        />
        <Slider
          label="Overlap"
          value={overlap}
          min={0}
          max={Math.min(300, size - 50)}
          step={10}
          onChange={setOverlap}
          note={
            strategy === 'structure'
              ? 'Hanya dipakai saat satu bagian terlalu panjang dan harus dipecah.'
              : 'Teks di ujung satu chunk diulang di awal chunk berikutnya.'
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Jumlah chunk" value={s.count} />
        <Stat label="Rata-rata panjang" value={s.avg} />
        <Stat
          label="Terpotong di tengah kalimat"
          value={s.cutMidSentence}
          tone={s.cutMidSentence ? 'bad' : 'good'}
        />
        <Stat label="Mencampur dua bagian" value={s.mixedSections} tone={s.mixedSections ? 'bad' : 'good'} />
        <Stat label="Karakter dobel (overlap)" value={s.duplicatedChars} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-fd-muted-foreground">
            <span>
              {custom === null ? SAMPLE_SOURCE : 'Teks kamu'} · {text.length} karakter · arahkan kursor ke teks untuk
              melihat chunk-nya
            </span>
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-5 rounded-sm"
                style={{ background: `repeating-linear-gradient(135deg, ${hue(0)} 0 4px, ${hue(1)} 4px 8px)` }}
              />
              overlap
            </span>
          </div>
          <div
            className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-[12.5px] leading-[1.75]"
            onMouseLeave={() => setHovered(null)}
          >
            {segs.map((seg) => {
              const owners = seg.owners;
              const piece = text.slice(seg.start, seg.end);
              if (owners.length === 0) return <span key={seg.start}>{piece}</span>;
              const lit = owners.includes(focus);
              const bg =
                owners.length > 1
                  ? `repeating-linear-gradient(135deg, ${hue(owners[0])} 0 4px, ${hue(owners[1])} 4px 8px)`
                  : hue(owners[0]);
              return (
                <span
                  key={seg.start}
                  onMouseEnter={() => setHovered(owners[owners.length - 1])}
                  onClick={() => setActive(owners[owners.length - 1])}
                  className="cursor-pointer rounded-[2px] transition-[outline,opacity]"
                  style={{
                    background: bg,
                    outline: lit ? '1.5px solid var(--color-fd-primary)' : 'none',
                    opacity: hovered !== null && !lit ? 0.55 : 1,
                  }}
                >
                  {piece}
                </span>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs">
            {custom === null ? (
              <button type="button" onClick={() => setCustom('')} className="text-fd-primary hover:underline">
                Pakai teks sendiri
              </button>
            ) : (
              <button type="button" onClick={() => setCustom(null)} className="text-fd-primary hover:underline">
                Kembali ke contoh pedoman
              </button>
            )}
          </div>
          {custom !== null && (
            <textarea
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value);
                setActive(0);
              }}
              placeholder="Tempel teks di sini. Baris yang diawali '# ' atau 'A. ' dianggap judul bagian."
              rows={6}
              className="mt-2 w-full rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-xs"
            />
          )}
        </div>

        <aside className="rounded-lg border border-fd-border bg-fd-background p-3" aria-live="polite">
          {sel ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  Chunk {current + 1}
                  <span className="font-normal text-fd-muted-foreground"> / {chunks.length}</span>
                </p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Chunk sebelumnya"
                    onClick={() => setActive(Math.max(current - 1, 0))}
                    className="rounded border border-fd-border px-2 text-sm disabled:opacity-40"
                    disabled={current === 0}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Chunk berikutnya"
                    onClick={() => setActive(Math.min(current + 1, chunks.length - 1))}
                    className="rounded border border-fd-border px-2 text-sm disabled:opacity-40"
                    disabled={current >= chunks.length - 1}
                  >
                    ›
                  </button>
                </div>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                <dt className="text-fd-muted-foreground">Panjang</dt>
                <dd className="font-mono">{sel.end - sel.start} karakter</dd>
                {sel.heading && (
                  <>
                    <dt className="text-fd-muted-foreground">Bagian</dt>
                    <dd>{sel.heading}</dd>
                  </>
                )}
                <dt className="text-fd-muted-foreground">Akhir</dt>
                <dd className={endsCleanly(text, sel) ? 'text-good' : 'text-bad'}>
                  {endsCleanly(text, sel) ? 'kalimat utuh' : 'terpotong'}
                </dd>
                <dt className="text-fd-muted-foreground">Isi</dt>
                <dd className={mixesSections(sel) ? 'text-bad' : 'text-good'}>
                  {mixesSections(sel) ? 'dua bagian atau lebih' : 'satu bagian'}
                </dd>
              </dl>
              <p className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded bg-fd-muted p-2 font-mono text-[11.5px] leading-relaxed">
                {sel.text}
              </p>
            </>
          ) : (
            <p className="text-sm text-fd-muted-foreground">Belum ada teks.</p>
          )}
        </aside>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <caption className="mb-2 text-left text-[11px] text-fd-muted-foreground">
            Semua strategi pada ukuran {size} dan overlap {overlap}
          </caption>
          <thead className="text-fd-muted-foreground">
            <tr className="border-b border-fd-border">
              <th className="py-1.5 pr-3 font-medium">Strategi</th>
              <th className="py-1.5 pr-3 font-medium">Chunk</th>
              <th className="py-1.5 pr-3 font-medium">Rata-rata</th>
              <th className="py-1.5 pr-3 font-medium">Terpotong</th>
              <th className="py-1.5 font-medium">Campur bagian</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {comparison.map((row) => (
              <tr
                key={row.id}
                className={`border-b border-fd-border/60 ${row.id === strategy ? 'text-fd-primary' : ''}`}
              >
                <td className="py-1.5 pr-3 font-sans">{row.label}</td>
                <td className="py-1.5 pr-3">{row.s.count}</td>
                <td className="py-1.5 pr-3">{row.s.avg}</td>
                <td className="py-1.5 pr-3">{row.s.cutMidSentence}</td>
                <td className="py-1.5">{row.s.mixedSections}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
