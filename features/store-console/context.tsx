"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import type { StoreApi } from "./api";
import { apiErrorMessage } from "./api";

interface StoreConsoleValue {
  api: StoreApi;
  /** Bearer token for raw XHR uploads (videos). */
  getToken: () => string | null;
  /** Where the "Bulk upload" button links to. */
  bulkUploadHref: string;
  catalogueHref: string;
}

const StoreConsoleContext = createContext<StoreConsoleValue | null>(null);

export function StoreConsoleProvider({ children, ...value }: StoreConsoleValue & { children: ReactNode }) {
  return <StoreConsoleContext.Provider value={value}>{children}</StoreConsoleContext.Provider>;
}

export function useStoreConsole(): StoreConsoleValue {
  const ctx = useContext(StoreConsoleContext);
  if (!ctx) throw new Error("useStoreConsole must be used inside <StoreConsoleProvider>");
  return ctx;
}

/** Minimal fetch-on-mount hook: { data, error, loading, reload, setData }. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadRef.current());
    } catch (e) {
      setError(apiErrorMessage(e, "Could not load data"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading, reload, setData };
}
