import { useEffect, useState } from "react";
import { pageQuery, type DirectoryWindow } from "@/lib/directory-window";
import type { SearchDirectoryParams } from "@/lib/types";

export async function fetchWindow(query: string, signal?: AbortSignal): Promise<DirectoryWindow> {
  const response = await fetch("/api/directory?" + query, { signal });
  if (!response.ok) throw new Error("Directory unavailable");
  return response.json();
}

type Load = { key: string; page?: DirectoryWindow; failed?: boolean; search?: boolean };

export function useWindow(
  initial: SearchDirectoryParams, seed: DirectoryWindow, params: SearchDirectoryParams, offset: number, size: number
) {
  const cached = params.q === initial.q && offset === seed.offset &&
    (seed.rows.length >= size || offset + seed.rows.length >= seed.total);
  const key = cached ? "" : pageQuery(params, offset, size);
  const [result, setResult] = useState<Load>();
  const [retry, setRetry] = useState(0);
  const delay = params.q && offset === 0 ? 100 : 0;
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const page = await fetchWindow(key, controller.signal);
        if (!controller.signal.aborted) setResult({ key, page, search: !!params.q });
      } catch {
        if (!controller.signal.aborted) setResult({ key, failed: true });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, delay, retry, params.q]);
  const current = result?.key === key ? result : undefined;
  return {
    page: cached ? seed : current?.page,
    // Leave the last page visible but inert while the next query is in flight.
    previous: !cached && !current && params.q && result?.search && result.page?.rows.length ? result.page : undefined,
    failed: current?.failed,
    retry: () => { setResult(undefined); setRetry(value => value + 1); }
  };
}
