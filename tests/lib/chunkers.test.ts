import { describe, expect, it } from 'vitest';
import {
  chunk,
  fixedChunks,
  recursiveChunks,
  sectionSpans,
  sentenceChunks,
  sentenceSpans,
  stats,
  structureChunks,
  type Strategy,
} from '@/lib/chunkers';
import { SAMPLE_TEXT } from '@/lib/sample-text';

const DOC = 'A. Satu\nKalimat pertama. Kalimat kedua!\nB. Dua\nIsi bagian dua.';

describe('fixedChunks', () => {
  it('steps by size minus overlap and covers the whole text', () => {
    const out = fixedChunks('abcdefghij', { size: 20, overlap: 0 });
    expect(out.map((c) => c.text)).toEqual(['abcdefghij']);
    const text = 'x'.repeat(100);
    const parts = fixedChunks(text, { size: 40, overlap: 10 });
    expect(parts.map((c) => [c.start, c.end])).toEqual([
      [0, 40],
      [30, 70],
      [60, 100],
    ]);
  });

  it('clamps overlap below size', () => {
    const parts = fixedChunks('y'.repeat(60), { size: 30, overlap: 500 });
    expect(parts.every((c) => c.end - c.start <= 30)).toBe(true);
    expect(parts.at(-1)!.end).toBe(60);
  });
});

describe('sentenceSpans', () => {
  it('ends at sentence punctuation and newlines but not at list markers', () => {
    const spans = sentenceSpans('a. Ini satu. Ini dua.\nD. Judul\nTiga');
    expect(spans.map((s) => 'a. Ini satu. Ini dua.\nD. Judul\nTiga'.slice(s.start, s.end))).toEqual([
      'a. Ini satu. ',
      'Ini dua.\n',
      'D. Judul\n',
      'Tiga',
    ]);
  });

  it('keeps decimals inside one sentence', () => {
    const spans = sentenceSpans('IPK minimal 3.00 untuk lulus. Selesai.');
    expect(spans).toHaveLength(2);
  });
});

describe('sectionSpans and structureChunks', () => {
  it('starts a section at every heading line', () => {
    const spans = sectionSpans(DOC);
    expect(spans.map((s) => s.heading)).toEqual(['A. Satu', 'B. Dua']);
    expect(spans[1].start).toBe(DOC.indexOf('B. Dua'));
  });

  it('never mixes two sections in one chunk', () => {
    const out = structureChunks(SAMPLE_TEXT, { size: 400, overlap: 40 });
    expect(stats(SAMPLE_TEXT, out).mixedSections).toBe(0);
    expect(out.every((c) => c.end - c.start <= 400)).toBe(true);
  });
});

describe('recursive and sentence chunking', () => {
  it('respects the size limit', () => {
    for (const size of [150, 300, 800]) {
      expect(recursiveChunks(SAMPLE_TEXT, { size, overlap: 30 }).every((c) => c.end - c.start <= size)).toBe(true);
    }
  });

  it('sentence chunks end on a sentence boundary', () => {
    const out = sentenceChunks(SAMPLE_TEXT, { size: 500, overlap: 0 });
    expect(stats(SAMPLE_TEXT, out).cutMidSentence).toBe(0);
  });

  it('fixed chunks cut sentences that the other strategies keep whole', () => {
    const fixed = stats(SAMPLE_TEXT, fixedChunks(SAMPLE_TEXT, { size: 500, overlap: 0 }));
    const sentence = stats(SAMPLE_TEXT, sentenceChunks(SAMPLE_TEXT, { size: 500, overlap: 0 }));
    expect(fixed.cutMidSentence).toBeGreaterThan(sentence.cutMidSentence);
  });
});

describe('every strategy', () => {
  const strategies: Strategy[] = ['fixed', 'recursive', 'sentence', 'structure'];
  it.each(strategies)('%s covers every character in order', (s) => {
    const out = chunk(SAMPLE_TEXT, s, { size: 350, overlap: 50 });
    expect(out[0].start).toBe(0);
    expect(out.at(-1)!.end).toBe(SAMPLE_TEXT.length);
    for (let i = 1; i < out.length; i++) {
      expect(out[i].start).toBeLessThanOrEqual(out[i - 1].end);
      expect(out[i].start).toBeGreaterThan(out[i - 1].start);
    }
  });

  it.each(strategies)('%s with zero overlap duplicates nothing', (s) => {
    const out = chunk(SAMPLE_TEXT, s, { size: 350, overlap: 0 });
    expect(stats(SAMPLE_TEXT, out).duplicatedChars).toBe(0);
  });
});
