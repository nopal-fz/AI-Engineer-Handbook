'use client';

import { recursiveChunks } from '@/lib/chunkers';
import { SAMPLE_TEXT } from '@/lib/sample-text';
import { Stepper, type Step } from '@/components/learn/stepper';

const SIZE = 220;
const OVERLAP = 60;
// The first section of the sample: a heading, one paragraph and the S-1 list item.
const DEMO = SAMPLE_TEXT.split('\nb. ')[0];

type Piece = { text: string; tooLong?: boolean; kind?: 'overlap' };

function Pieces({ pieces, caption }: { pieces: Piece[]; caption: string }) {
  return (
    <div>
      <div className="space-y-1.5">
        {pieces.map((p, i) => (
          <div key={i} className="flex items-stretch gap-2">
            <div
              className={`min-w-0 flex-1 rounded-md border px-2 py-1 font-mono text-[11px] leading-snug ${
                p.tooLong ? 'border-bad bg-bad/10' : 'border-fd-border bg-fd-muted'
              }`}
            >
              <span className="line-clamp-2 whitespace-pre-wrap">{p.text}</span>
            </div>
            <span
              className={`w-14 shrink-0 self-center text-right font-mono text-[11px] ${
                p.tooLong ? 'text-bad' : 'text-fd-muted-foreground'
              }`}
            >
              {p.text.length}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-fd-muted-foreground">{caption}</p>
    </div>
  );
}

const byLine = DEMO.split(/(?<=\n)/);
const bySentence = byLine.flatMap((l) => (l.length > SIZE ? l.split(/(?<=\. )/) : [l]));
const merged = recursiveChunks(DEMO, { size: SIZE, overlap: 0 });
const withOverlap = recursiveChunks(DEMO, { size: SIZE, overlap: OVERLAP });

const steps: Step[] = [
  {
    title: 'Mulai dari teks utuh',
    body: (
      <p>
        Batas ukuran chunk di contoh ini {SIZE} karakter. Contohnya awal bagian D (judul, paragraf pembuka, dan butir a),
        panjangnya {DEMO.length} karakter, jadi harus dipotong.
      </p>
    ),
    visual: <Pieces pieces={[{ text: DEMO, tooLong: DEMO.length > SIZE }]} caption="Merah = melebihi batas." />,
  },
  {
    title: 'Potong di pemisah paling kasar dulu',
    body: (
      <p>
        Splitter mencoba pemisah dari yang paling besar: paragraf (<code>\n\n</code>), lalu baris (<code>\n</code>).
        Teks ini tidak punya baris kosong, jadi yang dipakai pemisah baris.
      </p>
    ),
    visual: (
      <Pieces
        pieces={byLine.map((t) => ({ text: t, tooLong: t.length > SIZE }))}
        caption={`${byLine.length} potongan, ${byLine.filter((t) => t.length > SIZE).length} masih melebihi batas.`}
      />
    ),
  },
  {
    title: 'Potongan yang masih kepanjangan dipecah lagi',
    body: (
      <p>
        Hanya potongan yang masih melebihi batas yang turun ke pemisah berikutnya, yaitu akhir kalimat (
        <code>. </code>). Kalau masih kepanjangan juga, turun lagi ke spasi, lalu ke karakter.
      </p>
    ),
    visual: (
      <Pieces
        pieces={bySentence.map((t) => ({ text: t, tooLong: t.length > SIZE }))}
        caption={`${bySentence.length} potongan, semuanya sudah di bawah ${SIZE} karakter.`}
      />
    ),
  },
  {
    title: 'Gabungkan potongan kecil sampai mendekati batas',
    body: (
      <p>
        Potongan yang pendek, seperti judul bagian, digabung dengan tetangganya selama totalnya masih muat. Hasilnya
        lebih sedikit chunk, dan tiap chunk lebih berisi.
      </p>
    ),
    visual: (
      <Pieces
        pieces={merged.map((c) => ({ text: c.text }))}
        caption={`${merged.length} chunk final tanpa overlap.`}
      />
    ),
  },
  {
    title: 'Tambahkan overlap',
    body: (
      <p>
        Dengan overlap {OVERLAP} karakter, potongan terakhir dari sebuah chunk diulang di awal chunk berikutnya. Kalimat
        yang jatuh di perbatasan jadi tetap utuh di salah satu chunk, dengan biaya ada teks yang disimpan dua kali.
      </p>
    ),
    visual: (
      <Pieces
        pieces={withOverlap.map((c) => ({ text: c.text }))}
        caption={`${withOverlap.length} chunk dengan overlap ${OVERLAP} karakter.`}
      />
    ),
  },
];

export function ChunkingSteps() {
  return <Stepper steps={steps} interval={3200} />;
}
