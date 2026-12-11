'use client';

import { useState } from 'react';
import { validateArgs, type ToolSchema } from '@/lib/agent';

const SCHEMA: ToolSchema = {
  name: 'sisa_semester',
  description: 'Hitung sisa semester sampai batas masa studi maksimal.',
  parameters: {
    type: 'object',
    properties: {
      semester_sekarang: { type: 'integer', description: 'semester yang sedang dijalani' },
      jenjang: { type: 'string', enum: ['S-1', 'D-4', 'S-3'], description: 'jenjang studi' },
    },
    required: ['semester_sekarang', 'jenjang'],
  },
};
// Maximum study length per level, from the UNESA academic guide (S-1 and D-4: 14 semesters, S-3: 12).
const LIMIT: Record<string, number> = { 'S-1': 14, 'D-4': 14, 'S-3': 12 };

const PRESETS: { label: string; raw: string }[] = [
  { label: 'Benar', raw: '{"semester_sekarang": 9, "jenjang": "S-1"}' },
  { label: 'Angka sebagai teks', raw: '{"semester_sekarang": "9", "jenjang": "S-1"}' },
  { label: 'Argumen hilang', raw: '{"semester_sekarang": 9}' },
  { label: 'Nilai di luar enum', raw: '{"semester_sekarang": 9, "jenjang": "S1"}' },
  { label: 'Nama argumen dikarang', raw: '{"semester": 9, "jenjang": "S-1"}' },
  { label: 'JSON rusak', raw: "{semester_sekarang: 9, jenjang: 'S-1'}" },
];

export function ToolCallLab() {
  const [raw, setRaw] = useState(PRESETS[0].raw);
  const res = validateArgs(SCHEMA, raw);
  const reply = res.ok
    ? String(LIMIT[res.args.jenjang as string] - (res.args.semester_sekarang as number))
    : `error: ${res.errors.join('; ')}`;

  return (
    <div className="not-prose space-y-4 rounded-xl border border-fd-border bg-fd-card/50 p-4 md:p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <p className="text-xs font-medium">Skema tool yang dikirim ke model</p>
          <pre className="mt-1.5 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-fd-border bg-fd-background p-3 font-mono text-[11.5px] leading-relaxed">
            {JSON.stringify({ type: 'function', function: SCHEMA }, null, 2)}
          </pre>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium">Contoh output model</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setRaw(p.raw)}
                  className={`rounded-md border px-2 py-1 text-[11px] ${raw === p.raw ? 'border-fd-primary bg-amber-soft' : 'border-fd-border hover:border-fd-primary/60'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-xs">
            <span className="font-medium">Argumen yang ditulis model (boleh diedit)</span>
            <textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              spellCheck={false}
              rows={3}
              className="mt-1.5 w-full rounded-lg border border-fd-border bg-fd-background p-2.5 font-mono text-[12px]"
            />
          </label>
          <div className={`rounded-lg border p-3 text-xs ${res.ok ? 'border-good/60' : 'border-bad/60'}`}>
            <p className="font-semibold">{res.ok ? 'Lolos validasi, fungsi dijalankan' : 'Ditolak sebelum fungsi dijalankan'}</p>
            <p className="mt-1 text-fd-muted-foreground">Pesan yang dikirim balik ke model sebagai hasil tool:</p>
            <pre className="mt-1 whitespace-pre-wrap font-mono text-[12px]">{reply}</pre>
          </div>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-fd-muted-foreground">
        Error dikembalikan sebagai teks, bukan exception yang menghentikan program. Model membaca pesan itu dan biasanya memperbaiki argumennya di langkah berikutnya.
      </p>
    </div>
  );
}
