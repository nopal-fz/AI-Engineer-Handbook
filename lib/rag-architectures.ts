/**
 * RAG architectures as small graphs. A decision node has options; an edge with `when`
 * is followed only when that decision is set to that value. `activePath` walks the graph
 * from the start node so the UI can light up the route a question takes.
 */

export type NodeKind = 'start' | 'step' | 'decision' | 'end';
export type FlowNode = { id: string; label: string; x: number; y: number; kind: NodeKind; note?: string };
/** route: 'over' draws a retry loop above the boxes; 'back' draws a loop from a lower node back up to a decision. */
export type FlowEdge = { from: string; to: string; label?: string; when?: { decision: string; value: string }; route?: 'over' | 'back' };
export type Decision = { id: string; question: string; options: { value: string; label: string }[] };

export type Architecture = {
  id: string;
  name: string;
  summary: string;
  source?: { label: string; url: string };
  nodes: FlowNode[];
  edges: FlowEdge[];
  decisions: Decision[];
};

export const ARCHITECTURES: Architecture[] = [
  {
    id: 'naive',
    name: 'Naive RAG',
    summary: 'Satu kali retrieval, langsung ke prompt. Titik awal semua sistem RAG.',
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 90, kind: 'start' },
      { id: 'ret', label: 'Retrieve top-k', x: 230, y: 90, kind: 'step', note: 'Dense saja, chunk berukuran tetap.' },
      { id: 'prompt', label: 'Rakit prompt', x: 390, y: 90, kind: 'step' },
      { id: 'llm', label: 'LLM', x: 550, y: 90, kind: 'step' },
      { id: 'a', label: 'Jawaban', x: 700, y: 90, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'ret' },
      { from: 'ret', to: 'prompt' },
      { from: 'prompt', to: 'llm' },
      { from: 'llm', to: 'a' },
    ],
    decisions: [],
  },
  {
    id: 'advanced',
    name: 'Advanced RAG',
    summary: 'Naive RAG ditambah perbaikan sebelum retrieval (query transformation) dan sesudahnya (reranking).',
    source: { label: 'Gao dkk., 2023', url: 'https://arxiv.org/abs/2312.10997' },
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 90, kind: 'start' },
      { id: 'tr', label: 'Query transform', x: 200, y: 90, kind: 'step', note: 'Rewrite, multi-query, HyDE (Bab 6).' },
      { id: 'ret', label: 'Hybrid retrieve', x: 330, y: 90, kind: 'step', note: 'Dense + BM25, RRF (Bab 5).' },
      { id: 'rr', label: 'Rerank', x: 460, y: 90, kind: 'step', note: 'Cross-encoder, MMR (Bab 7).' },
      { id: 'llm', label: 'Prompt + LLM', x: 590, y: 90, kind: 'step' },
      { id: 'a', label: 'Jawaban', x: 710, y: 90, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'tr' },
      { from: 'tr', to: 'ret' },
      { from: 'ret', to: 'rr' },
      { from: 'rr', to: 'llm' },
      { from: 'llm', to: 'a' },
    ],
    decisions: [],
  },
  {
    id: 'crag',
    name: 'Corrective RAG',
    summary:
      'Setelah retrieval, sebuah penilai mengecek apakah chunk benar-benar relevan. Kalau tidak, sistem mencari lagi dengan cara lain atau menolak menjawab.',
    source: { label: 'Yan dkk., 2024', url: 'https://arxiv.org/abs/2401.15884' },
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 70, kind: 'start' },
      { id: 'ret', label: 'Retrieve', x: 210, y: 70, kind: 'step' },
      { id: 'grade', label: 'Relevan?', x: 360, y: 70, kind: 'decision', note: 'Penilai: LLM atau model kecil.' },
      { id: 'gen', label: 'Generate', x: 540, y: 70, kind: 'step' },
      { id: 'a', label: 'Jawaban', x: 690, y: 70, kind: 'end' },
      { id: 'more', label: 'Cari tambahan', x: 540, y: 170, kind: 'step', note: 'Di paper: web search. Di pedoman: query rewrite.' },
      { id: 'abs', label: 'Tidak ditemukan', x: 360, y: 200, kind: 'end', note: 'Di paper, hasil "incorrect" membuang chunk lalu mencari di web. Untuk dokumen tertutup seperti pedoman, menolak menjawab lebih aman.' },
    ],
    edges: [
      { from: 'q', to: 'ret' },
      { from: 'ret', to: 'grade' },
      { from: 'grade', to: 'gen', label: 'relevan', when: { decision: 'grade', value: 'yes' } },
      { from: 'grade', to: 'more', label: 'ragu', when: { decision: 'grade', value: 'unsure' } },
      { from: 'grade', to: 'abs', label: 'tidak', when: { decision: 'grade', value: 'no' } },
      { from: 'more', to: 'gen' },
      { from: 'gen', to: 'a' },
    ],
    decisions: [
      {
        id: 'grade',
        question: 'Hasil penilaian chunk',
        options: [
          { value: 'yes', label: 'Relevan' },
          { value: 'unsure', label: 'Ragu-ragu' },
          { value: 'no', label: 'Tidak relevan' },
        ],
      },
    ],
  },
  {
    id: 'selfrag',
    name: 'Self-RAG',
    summary:
      'Model memutuskan sendiri kapan perlu retrieval, lalu menilai apakah jawabannya didukung bukti. Di paper aslinya, keputusan ini berupa token khusus yang dilatih.',
    source: { label: 'Asai dkk., 2023', url: 'https://arxiv.org/abs/2310.11511' },
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 80, kind: 'start' },
      { id: 'need', label: 'Perlu retrieval?', x: 220, y: 80, kind: 'decision' },
      { id: 'direct', label: 'Jawab langsung', x: 220, y: 200, kind: 'step' },
      { id: 'ret', label: 'Retrieve', x: 370, y: 80, kind: 'step' },
      { id: 'gen', label: 'Generate', x: 510, y: 80, kind: 'step' },
      { id: 'sup', label: 'Didukung bukti?', x: 650, y: 80, kind: 'decision' },
      { id: 'a', label: 'Jawaban', x: 650, y: 200, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'need' },
      { from: 'need', to: 'direct', label: 'tidak', when: { decision: 'need', value: 'no' } },
      { from: 'need', to: 'ret', label: 'ya', when: { decision: 'need', value: 'yes' } },
      { from: 'direct', to: 'a' },
      { from: 'ret', to: 'gen' },
      { from: 'gen', to: 'sup' },
      { from: 'sup', to: 'a', label: 'ya', when: { decision: 'sup', value: 'yes' }, route: 'over' },
      { from: 'sup', to: 'ret', label: 'tidak, ulangi', when: { decision: 'sup', value: 'no' }, route: 'over' },
    ],
    decisions: [
      {
        id: 'need',
        question: 'Perlu retrieval?',
        options: [
          { value: 'yes', label: 'Ya' },
          { value: 'no', label: 'Tidak (sapaan, pengetahuan umum)' },
        ],
      },
      {
        id: 'sup',
        question: 'Jawaban didukung bukti?',
        options: [
          { value: 'yes', label: 'Ya' },
          { value: 'no', label: 'Tidak' },
        ],
      },
    ],
  },
  {
    id: 'adaptive',
    name: 'Adaptive RAG',
    summary: 'Sebuah router menilai kerumitan pertanyaan, lalu memilih jalur yang paling murah yang masih cukup.',
    source: { label: 'Jeong dkk., 2024', url: 'https://arxiv.org/abs/2403.14403' },
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 120, kind: 'start' },
      { id: 'route', label: 'Seberapa rumit?', x: 230, y: 120, kind: 'decision', note: 'Classifier kecil atau LLM.' },
      { id: 'none', label: 'LLM saja', x: 430, y: 40, kind: 'step' },
      { id: 'single', label: 'Satu kali retrieval', x: 430, y: 120, kind: 'step' },
      { id: 'multi', label: 'Retrieval berulang', x: 430, y: 200, kind: 'step', note: 'Pecah pertanyaan, cari per bagian.' },
      { id: 'a', label: 'Jawaban', x: 650, y: 120, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'route' },
      { from: 'route', to: 'none', label: 'sederhana', when: { decision: 'route', value: 'simple' } },
      { from: 'route', to: 'single', label: 'sedang', when: { decision: 'route', value: 'medium' } },
      { from: 'route', to: 'multi', label: 'rumit', when: { decision: 'route', value: 'complex' } },
      { from: 'none', to: 'a' },
      { from: 'single', to: 'a' },
      { from: 'multi', to: 'a' },
    ],
    decisions: [
      {
        id: 'route',
        question: 'Kerumitan pertanyaan',
        options: [
          { value: 'simple', label: 'Sederhana' },
          { value: 'medium', label: 'Sedang' },
          { value: 'complex', label: 'Rumit, banyak langkah' },
        ],
      },
    ],
  },
  {
    id: 'agentic',
    name: 'Agentic RAG',
    summary:
      'Retrieval jadi salah satu tool yang dipanggil agen. Agen merencanakan langkah, memanggil tool, membaca hasilnya, dan berulang sampai merasa cukup.',
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 110, kind: 'start' },
      { id: 'plan', label: 'Agen: pilih aksi', x: 230, y: 110, kind: 'decision' },
      { id: 'search', label: 'Tool: cari pedoman', x: 430, y: 30, kind: 'step' },
      { id: 'calc', label: 'Tool: kalkulator', x: 430, y: 110, kind: 'step' },
      { id: 'obs', label: 'Baca hasil', x: 430, y: 200, kind: 'step' },
      { id: 'a', label: 'Jawaban', x: 650, y: 110, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'plan' },
      { from: 'plan', to: 'search', label: 'cari', when: { decision: 'plan', value: 'search' } },
      { from: 'plan', to: 'calc', label: 'hitung', when: { decision: 'plan', value: 'calc' } },
      { from: 'plan', to: 'a', label: 'cukup', when: { decision: 'plan', value: 'answer' } },
      { from: 'search', to: 'obs' },
      { from: 'calc', to: 'obs' },
      { from: 'obs', to: 'plan', route: 'back' },
    ],
    decisions: [
      {
        id: 'plan',
        question: 'Aksi berikutnya',
        options: [
          { value: 'search', label: 'Cari di pedoman' },
          { value: 'calc', label: 'Hitung (misal sisa semester)' },
          { value: 'answer', label: 'Sudah cukup, jawab' },
        ],
      },
    ],
  },
  {
    id: 'graphrag',
    name: 'GraphRAG',
    summary:
      'Saat indexing, LLM mengekstrak entitas dan relasi jadi graf, lalu meringkas kelompok entitas. Pertanyaan global ("apa tema utama dokumen ini?") dijawab dari ringkasan, bukan dari chunk.',
    source: { label: 'Edge dkk., 2024', url: 'https://arxiv.org/abs/2404.16130' },
    nodes: [
      { id: 'q', label: 'Pertanyaan', x: 70, y: 110, kind: 'start' },
      { id: 'kind', label: 'Jenis pertanyaan', x: 230, y: 110, kind: 'decision' },
      { id: 'local', label: 'Cari entitas + tetangganya', x: 440, y: 50, kind: 'step' },
      { id: 'global', label: 'Gabung ringkasan komunitas', x: 440, y: 170, kind: 'step' },
      { id: 'a', label: 'Jawaban', x: 660, y: 110, kind: 'end' },
    ],
    edges: [
      { from: 'q', to: 'kind' },
      { from: 'kind', to: 'local', label: 'spesifik', when: { decision: 'kind', value: 'local' } },
      { from: 'kind', to: 'global', label: 'menyeluruh', when: { decision: 'kind', value: 'global' } },
      { from: 'local', to: 'a' },
      { from: 'global', to: 'a' },
    ],
    decisions: [
      {
        id: 'kind',
        question: 'Jenis pertanyaan',
        options: [
          { value: 'local', label: 'Spesifik (tentang satu hal)' },
          { value: 'global', label: 'Menyeluruh (seluruh dokumen)' },
        ],
      },
    ],
  },
];

export function defaultChoices(a: Architecture): Record<string, string> {
  return Object.fromEntries(a.decisions.map((d) => [d.id, d.options[0].value]));
}

/** Nodes and edges on the route from the start node, following the chosen decisions. Loops are walked once. */
export function activePath(a: Architecture, choices: Record<string, string>): { nodes: string[]; edges: string[] } {
  // Breadth-first, so parallel branches (several unconditional edges out of one node) all light up.
  const start = a.nodes.find((n) => n.kind === 'start')!;
  const nodes = [start.id];
  const edges: string[] = [];
  const seen = new Set<string>();
  const visited = new Set([start.id]);
  const queue = [start.id];
  while (queue.length && edges.length < 40) {
    const current = queue.shift()!;
    const out = a.edges.filter((e) => e.from === current && (!e.when || choices[e.when.decision] === e.when.value));
    for (const edge of out) {
      const key = `${edge.from}->${edge.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push(key);
      nodes.push(edge.to);
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return { nodes, edges };
}
