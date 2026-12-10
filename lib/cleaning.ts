/**
 * Text cleaning steps for PDF output, mirrored from scripts/precompute/sample_text.py.
 * With every step on, cleaning RAW_TEXT gives exactly SAMPLE_TEXT (checked in tests).
 */

const HEADING = /^(BAB\s+[IVXLC]+\b|[A-Z]\.\s+\S)/;
const LIST_ITEM = /^([a-z]\.|\d+(\.\d+)+\.?|\d+[.)]|\(\d+\)|[-•])\s+\S/;
const SENTENCE_END = /[.:;?!]$/;

export type CleaningOptions = {
  /** Drop lines that hold nothing but a number: the printed page number. */
  pageNumbers: boolean;
  /** Join a line to the previous one when the previous one stops mid-sentence. */
  unwrapLines: boolean;
};

export function removePageNumbers(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^\s*\d+\s*$/.test(line))
    .join('\n');
}

export function unwrapLines(text: string): string {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const line of lines) {
    const startsBlock = HEADING.test(line) || LIST_ITEM.test(line);
    const prev = out.at(-1);
    if (prev !== undefined && !startsBlock && !SENTENCE_END.test(prev) && !HEADING.test(prev)) {
      out[out.length - 1] = `${prev} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out.join('\n');
}

export function clean(text: string, opts: CleaningOptions): string {
  let out = text;
  if (opts.pageNumbers) out = removePageNumbers(out);
  if (opts.unwrapLines) out = unwrapLines(out);
  return out;
}

export type CleaningReport = {
  lines: number;
  /** Lines that stop mid-sentence and continue on the next line: PDF wraps. */
  brokenLines: number;
  /** Lines that hold only a number. */
  pageNumberLines: number;
};

export function report(text: string): CleaningReport {
  const lines = text.split('\n').map((l) => l.trim());
  let broken = 0;
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i];
    const next = lines[i + 1];
    if (!line || !next) continue;
    if (HEADING.test(line) || /^\d+$/.test(line)) continue;
    if (SENTENCE_END.test(line)) continue;
    if (HEADING.test(next) || LIST_ITEM.test(next) || /^\d+$/.test(next)) continue;
    broken++;
  }
  return {
    lines: lines.filter(Boolean).length,
    brokenLines: broken,
    pageNumberLines: lines.filter((l) => /^\d+$/.test(l)).length,
  };
}
