'use client';

import { Stepper, type Step } from '@/components/learn/stepper';

function Box({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-fd-border bg-fd-muted p-3">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-fd-muted-foreground">{label}</p>
      <div className="mt-1.5 whitespace-pre-wrap font-mono text-[12px] leading-relaxed">{children}</div>
    </div>
  );
}

const Mark = ({ children }: { children: React.ReactNode }) => (
  <mark className="rounded bg-amber-soft px-0.5 text-fd-foreground">{children}</mark>
);

const steps: Step[] = [
  {
    title: 'Pertanyaan masuk',
    body: <p>Pengguna bertanya dengan bahasanya sendiri. LLM tidak bisa diandalkan untuk tahu isi pedoman edisi 2024 ini dari ingatannya.</p>,
    visual: <Box label="pertanyaan">Maksimal berapa semester kuliah S1 di Unesa?</Box>,
  },
  {
    title: 'Pertanyaan diubah jadi vektor',
    body: (
      <p>
        Model embedding yang sama dengan yang dipakai untuk chunk mengubah pertanyaan jadi vektor, supaya keduanya bisa
        dibandingkan.
      </p>
    ),
    visual: <Box label="vektor pertanyaan · ilustrasi, aslinya 384 angka">[0.021, -0.047, 0.013, 0.088, ...]</Box>,
  },
  {
    title: 'Cari chunk yang paling mirip',
    body: (
      <p>
        Vektor pertanyaan dibandingkan dengan vektor 30 chunk pedoman. Chunk dengan kemiripan tertinggi diambil. Di sini
        yang terambil bagian D, Beban dan Masa Studi.
      </p>
    ),
    visual: (
      <Box label="chunk terambil · hlm. 5">
        a. Masa dan Beban Belajar Jenjang Sarjana (S-1) ... Beban belajar untuk jenjang S-1 dan D-IV adalah minimal 144
        sks dengan masa tempuh Kurikulum 8 semester dan <Mark>masa studi di UNESA maksimal 14 semester</Mark>.
      </Box>
    ),
  },
  {
    title: 'Rakit prompt',
    body: (
      <p>
        Chunk dimasukkan ke prompt bersama instruksi. Instruksinya membatasi LLM: jawab dari konteks, sebut sumber, dan
        akui kalau tidak tahu.
      </p>
    ),
    visual: (
      <Box label="prompt">
        {`Jawab hanya berdasarkan konteks. Jika jawabannya tidak ada, tulis "Tidak ditemukan". Sebutkan halamannya.

Konteks (hlm. 5):
... masa studi di UNESA maksimal 14 semester ...

Pertanyaan: Maksimal berapa semester kuliah S1 di Unesa?`}
      </Box>
    ),
  },
  {
    title: 'LLM menjawab dari konteks',
    body: (
      <p>
        LLM tidak perlu mengingat apa pun. Fakta yang dibutuhkan sudah ada di prompt, jadi tugasnya hanya membaca dan
        merangkum.
      </p>
    ),
    visual: <Box label="jawaban">Masa studi S1 di UNESA maksimal 14 semester (Pedoman Akademik, hlm. 5).</Box>,
  },
];

export function RagFlowSteps() {
  return <Stepper steps={steps} interval={3000} />;
}
