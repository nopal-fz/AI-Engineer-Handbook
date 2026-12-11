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

const steps: Step[] = [
  {
    title: 'Tugas dan daftar tool masuk ke prompt',
    body: (
      <p>
        Selain pesan pengguna, request ke model membawa daftar tool: nama, deskripsi, dan skema argumen. Model belum menjalankan apa pun. Ia hanya
        tahu tool apa yang tersedia.
      </p>
    ),
    visual: (
      <Box label="request ke model">
        {`system: Kamu asisten akademik UNESA ...
user:   Saya semester 9. Berapa semester lagi sisa masa studi saya?
tools:  cari_pedoman(kueri), kalkulator(ekspresi)`}
      </Box>
    ),
  },
  {
    title: 'Model memilih aksi',
    body: (
      <p>
        Model membalas dengan permintaan memanggil tool, bukan teks jawaban. Isinya nama tool dan argumen dalam JSON. Di sinilah bagian
        &quot;reasoning&quot; dari ReAct terjadi: model memutuskan apa yang perlu ia ketahui dulu.
      </p>
    ),
    visual: <Box label="balasan model">{`tool_call: cari_pedoman({"kueri": "masa studi maksimal S-1"})`}</Box>,
  },
  {
    title: 'Kode kita menjalankan tool',
    body: (
      <p>
        Model tidak bisa menjalankan fungsi. Kode kita yang membaca tool call, memvalidasi argumennya, menjalankan fungsi, dan menangkap
        error. Hasilnya dijadikan pesan baru dengan peran <code>tool</code>.
      </p>
    ),
    visual: <Box label="hasil tool · hlm. 5">{`... masa studi di UNESA maksimal 14 semester.`}</Box>,
  },
  {
    title: 'Model membaca hasil, lalu memilih lagi',
    body: (
      <p>
        Seluruh riwayat, termasuk hasil tool, dikirim ulang ke model. Model melihat masih ada hitungan yang perlu dilakukan, jadi ia memanggil
        tool lain.
      </p>
    ),
    visual: (
      <Box label="balasan model">
        {`tool_call: kalkulator({"ekspresi": "14 - 9"})
hasil:     5`}
      </Box>
    ),
  },
  {
    title: 'Tidak ada tool call lagi, berarti selesai',
    body: (
      <p>
        Saat balasan model berisi teks tanpa tool call, loop berhenti dan teks itu jadi jawaban. Kalau model terus memanggil tool, batas langkah
        yang menghentikannya.
      </p>
    ),
    visual: <Box label="jawaban">Sisa masa studi maksimal Anda 5 semester lagi (Pedoman Akademik UNESA 2024, hlm. 5).</Box>,
  },
];

export function AgentLoopSteps() {
  return <Stepper steps={steps} />;
}
