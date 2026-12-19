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
    title: 'Dataset evaluasi',
    body: <p>Semua dimulai dari kumpulan contoh yang mewakili penggunaan nyata, lengkap dengan jawaban atau perilaku yang diharapkan. Tanpa ini, setiap perubahan hanya bisa dinilai dengan perasaan.</p>,
    visual: <Box label="golden_set.jsonl · 73 baris">{`{"id": "a08", "question": "Berapa masa studi maksimal ...", "answerable": true, "gold": ["BAB I | D. Beban dan Masa Studi"]}
{"id": "u02", "question": "Berapa biaya parkir ...", "answerable": false}`}</Box>,
  },
  {
    title: 'Ubah sesuatu, lalu ukur',
    body: <p>Prompt, model, chunking, atau retriever diganti di satu versi. Versi baru dijalankan di dataset yang sama dan dinilai dengan metrik yang sama, dengan kode, penilai LLM, atau manusia.</p>,
    visual: <Box label="eksperimen">{`prompt v1 vs v2 · 73 pertanyaan · penilai LLM + label manual`}</Box>,
  },
  {
    title: 'Gate di CI',
    body: <p>Perubahan hanya boleh masuk kalau metriknya tidak turun melewati batas yang disepakati. Gate ini berjalan otomatis di setiap pull request, seperti unit test.</p>,
    visual: <Box label="ci · contoh">{`selisih -0,014 (95% CI -0,082 sampai +0,055) · batas -0,02 · DITOLAK`}</Box>,
  },
  {
    title: 'Rilis dengan tracing',
    body: <p>Di production, setiap permintaan dicatat sebagai trace: langkah apa saja yang terjadi, berapa lama, berapa token, prompt versi berapa, dan apa jawabannya.</p>,
    visual: <Box label="trace · contoh">{`rag 14.2 s
├ retrieve   3 ms
├ rerank   1.1 s
└ generate 13.1 s · 1.812 token masuk · 48 keluar`}</Box>,
  },
  {
    title: 'Monitor, lalu kembali ke dataset',
    body: <p>Metrik online (latensi, biaya, tingkat penolakan, umpan balik) dan pergeseran jenis pertanyaan dipantau. Kasus gagal yang ditemukan di production dimasukkan ke dataset evaluasi, dan siklusnya berulang.</p>,
    visual: <Box label="alert · contoh">{`tingkat "Tidak ditemukan" 7 hari terakhir: 31% (biasanya 18%)
→ 25 pertanyaan baru ditambahkan ke golden set`}</Box>,
  },
];

export function LlmopsLoopSteps() {
  return <Stepper steps={steps} />;
}
