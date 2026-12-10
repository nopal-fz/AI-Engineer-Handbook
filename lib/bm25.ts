/**
 * BM25 (Robertson and Zaragoza, 2009) over short Indonesian texts, computed in the browser.
 * Tokens are lower-cased letters and digits; a small stopword list removes function words.
 * No stemming, so "mahasiswa" and "kemahasiswaan" are different terms.
 */

export const STOPWORDS = new Set(
  (
    'yang dan di ke dari untuk dengan adalah ini itu pada atau dalam oleh akan tidak ada juga sebagai ' +
    'bisa dapat telah sudah harus jika kalau apa apakah bagaimana berapa kapan siapa mana gimana ' +
    'saya gw gue aku kamu dia kami kita mereka nya ga gak nggak tidak bukan pun lah kah tah sih dong ' +
    'yg dgn utk tsb para setiap secara serta maupun bagi tentang antara hingga sampai sesuai tersebut'
  ).split(' '),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export type Bm25Index = {
  docs: string[][];
  df: Map<string, number>;
  avgLen: number;
  k1: number;
  b: number;
};

export function buildBm25(texts: string[], k1 = 1.5, b = 0.75): Bm25Index {
  const docs = texts.map(tokenize);
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
  return { docs, df, avgLen, k1, b };
}

/** Lucene-style idf, never negative. */
export function idf(index: Bm25Index, term: string): number {
  const n = index.docs.length;
  const df = index.df.get(term) ?? 0;
  return Math.log(1 + (n - df + 0.5) / (df + 0.5));
}

export function bm25Scores(index: Bm25Index, query: string): number[] {
  const terms = tokenize(query);
  return index.docs.map((doc) => {
    let score = 0;
    for (const t of terms) {
      const tf = doc.filter((x) => x === t).length;
      if (!tf) continue;
      const norm = tf + index.k1 * (1 - index.b + (index.b * doc.length) / index.avgLen);
      score += idf(index, t) * ((tf * (index.k1 + 1)) / norm);
    }
    return score;
  });
}
