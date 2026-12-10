'use client';

import { useEffect, useState } from 'react';

const cache = new Map<string, Promise<unknown>>();

/** Fetch a JSON file from /public once per page load and share it between widgets. */
export function useJson<T>(url: string): { data: T | null; error: boolean } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.json()));
    cache
      .get(url)!
      .then((d) => alive && setData(d as T))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [url]);
  return { data, error };
}
