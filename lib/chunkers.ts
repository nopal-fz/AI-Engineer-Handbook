/**
 * Chunking strategies used by the chunking playground.
 * Sizes are in characters. Every chunk keeps its [start, end) offsets in the
 * original text so the UI can colour the source and show overlap.
 */

export type Chunk = {
  start: number;
  end: number;
  text: string;
  heading?: string;
};

export type Strategy = 'fixed' | 'recursive' | 'sentence' | 'structure';

export type ChunkOptions = {
  size: number;
  overlap: number;
};

/** Lines that open a new section: "BAB II", "D. Beban dan Masa Studi", or a markdown heading. */
const HEADING = /^(?:BAB\s+[IVXLC]+\b.*|[A-Z]\.\s+\S.*|#{1,6}\s+\S.*)$/;

export function isHeadingLine(line: string): boolean {
  return HEADING.test(line.trim());
}

function clampOptions({ size, overlap }: ChunkOptions): ChunkOptions {
  const s = Math.max(20, Math.floor(size));
  const o = Math.max(0, Math.min(Math.floor(overlap), s - 1));
  return { size: s, overlap: o };
}

function make(text: string, start: number, end: number, heading?: string): Chunk {
  return { start, end, text: text.slice(start, end), heading };
}

/** Fixed-size windows; the next window starts `size - overlap` characters later. */
export function fixedChunks(text: string, opts: ChunkOptions): Chunk[] {
  const { size, overlap } = clampOptions(opts);
  const step = size - overlap;
  const out: Chunk[] = [];
  for (let start = 0; start < text.length; start += step) {
    const end = Math.min(start + size, text.length);
    out.push(make(text, start, end));
    if (end === text.length) break;
  }
  return out;
}

type Span = { start: number; end: number };

/** Split [start, end) at every occurrence of `sep`, keeping the separator at the end of each piece. */
function splitSpan(text: string, span: Span, sep: string): Span[] {
  if (sep === '') {
    const out: Span[] = [];
    for (let i = span.start; i < span.end; i++) out.push({ start: i, end: i + 1 });
    return out;
  }
  const out: Span[] = [];
  let cursor = span.start;
  while (cursor < span.end) {
    const idx = text.indexOf(sep, cursor);
    if (idx === -1 || idx >= span.end) {
      out.push({ start: cursor, end: span.end });
      break;
    }
    const end = Math.min(idx + sep.length, span.end);
    out.push({ start: cursor, end });
    cursor = end;
  }
  return out;
}

/**
 * Pack consecutive pieces into windows of at most `size` characters.
 * When a window is closed, trailing pieces totalling at most `overlap`
 * characters are carried into the next one.
 */
function pack(pieces: Span[], size: number, overlap: number): Span[] {
  const out: Span[] = [];
  let current: Span[] = [];
  const length = (spans: Span[]) => (spans.length ? spans[spans.length - 1].end - spans[0].start : 0);

  for (const piece of pieces) {
    const candidate = [...current, piece];
    if (current.length && length(candidate) > size) {
      out.push({ start: current[0].start, end: current[current.length - 1].end });
      let carry: Span[] = [];
      for (let i = current.length - 1; i >= 0; i--) {
        const next = [current[i], ...carry];
        if (length(next) > overlap) break;
        carry = next;
      }
      // Drop the carry if it would leave no room for the new piece.
      while (carry.length && length([...carry, piece]) > size) carry = carry.slice(1);
      current = [...carry, piece];
    } else {
      current = candidate;
    }
  }
  if (current.length) out.push({ start: current[0].start, end: current[current.length - 1].end });
  return out;
}

const RECURSIVE_SEPARATORS = ['\n\n', '\n', '. ', ' ', ''];

function recursiveSpans(text: string, span: Span, size: number, overlap: number, level: number): Span[] {
  if (span.end - span.start <= size) return [span];
  const seps = RECURSIVE_SEPARATORS.slice(level);
  const sepIndex = seps.findIndex((s) => s === '' || text.slice(span.start, span.end).includes(s));
  const sep = seps[sepIndex];
  const nextLevel = level + sepIndex + 1;
  const pieces: Span[] = [];
  for (const p of splitSpan(text, span, sep)) {
    if (p.end - p.start > size) pieces.push(...recursiveSpans(text, p, size, overlap, nextLevel));
    else pieces.push(p);
  }
  return pack(pieces, size, overlap);
}

/** LangChain-style recursive splitting: paragraphs, then lines, then sentences, then words. */
export function recursiveChunks(text: string, opts: ChunkOptions): Chunk[] {
  const { size, overlap } = clampOptions(opts);
  return recursiveSpans(text, { start: 0, end: text.length }, size, overlap, 0).map((s) =>
    make(text, s.start, s.end),
  );
}

/**
 * Sentence spans. A sentence ends at . ! ? followed by whitespace, or at a newline.
 * A period after a single letter or number ("a.", "D.", "1.") is a list marker, not an end.
 * Trailing whitespace stays with the sentence so spans tile the text without gaps.
 */
export function sentenceSpans(text: string): Span[] {
  const out: Span[] = [];
  let start = 0;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    let isEnd = false;
    if (ch === '\n') {
      isEnd = true;
    } else if ((ch === '.' || ch === '!' || ch === '?') && (i + 1 >= text.length || /\s/.test(text[i + 1]))) {
      const word = text.slice(start, i).split(/\s+/).pop() ?? '';
      isEnd = !(ch === '.' && /^[(]?[A-Za-z0-9]{1,2}$/.test(word));
    }
    i++;
    if (isEnd) {
      while (i < text.length && /[ \t\n]/.test(text[i])) i++;
      out.push({ start, end: i });
      start = i;
    }
  }
  if (start < text.length) out.push({ start, end: text.length });
  return out;
}

/** Whole sentences packed up to `size`; a sentence longer than `size` becomes its own chunk. */
export function sentenceChunks(text: string, opts: ChunkOptions): Chunk[] {
  const { size, overlap } = clampOptions(opts);
  return pack(sentenceSpans(text), size, overlap).map((s) => make(text, s.start, s.end));
}

/** Section spans that start at each heading line. */
export function sectionSpans(text: string): (Span & { heading?: string })[] {
  const out: (Span & { heading?: string })[] = [];
  let lineStart = 0;
  let current: (Span & { heading?: string }) | null = null;
  while (lineStart < text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl + 1;
    const line = text.slice(lineStart, lineEnd);
    if (isHeadingLine(line)) {
      if (current) out.push({ ...current, end: lineStart });
      current = { start: lineStart, end: lineEnd, heading: line.trim() };
    } else if (!current) {
      current = { start: lineStart, end: lineEnd };
    }
    lineStart = lineEnd;
  }
  if (current) out.push({ ...current, end: text.length });
  return out.filter((s) => s.end > s.start);
}

/** One chunk per section; sections longer than `size` are split recursively and keep their heading. */
export function structureChunks(text: string, opts: ChunkOptions): Chunk[] {
  const { size, overlap } = clampOptions(opts);
  const out: Chunk[] = [];
  for (const section of sectionSpans(text)) {
    for (const s of recursiveSpans(text, section, size, overlap, 0)) {
      out.push(make(text, s.start, s.end, section.heading));
    }
  }
  return out;
}

export function chunk(text: string, strategy: Strategy, opts: ChunkOptions): Chunk[] {
  switch (strategy) {
    case 'fixed':
      return fixedChunks(text, opts);
    case 'recursive':
      return recursiveChunks(text, opts);
    case 'sentence':
      return sentenceChunks(text, opts);
    case 'structure':
      return structureChunks(text, opts);
  }
}

export type ChunkStats = {
  count: number;
  avg: number;
  min: number;
  max: number;
  /** Chunks whose last character is not the end of a sentence, a line, or the document. */
  cutMidSentence: number;
  /** Chunks that contain a heading line after their first line, i.e. mix two sections. */
  mixedSections: number;
  /** Characters stored more than once because of overlap. */
  duplicatedChars: number;
};

export function endsCleanly(text: string, c: Chunk): boolean {
  if (c.end >= text.length) return true;
  const tail = c.text.replace(/\s+$/, '');
  if (tail.length === 0) return true;
  const lastLine = tail.slice(tail.lastIndexOf('\n') + 1);
  return /[.!?:;]$/.test(tail) || isHeadingLine(lastLine) || /\n[ \t]*$/.test(c.text) || text[c.end] === '\n';
}

export function mixesSections(c: Chunk): boolean {
  const lines = c.text.split('\n');
  return lines.slice(1).some((l) => isHeadingLine(l));
}

export function stats(text: string, chunks: Chunk[]): ChunkStats {
  const lengths = chunks.map((c) => c.end - c.start);
  const covered = new Set<number>();
  let total = 0;
  for (const c of chunks) {
    total += c.end - c.start;
    for (let i = c.start; i < c.end; i++) covered.add(i);
  }
  return {
    count: chunks.length,
    avg: chunks.length ? Math.round(total / chunks.length) : 0,
    min: lengths.length ? Math.min(...lengths) : 0,
    max: lengths.length ? Math.max(...lengths) : 0,
    cutMidSentence: chunks.filter((c) => !endsCleanly(text, c)).length,
    mixedSections: chunks.filter(mixesSections).length,
    duplicatedChars: total - covered.size,
  };
}
