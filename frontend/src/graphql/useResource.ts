"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "./client";
export async function action<T = any>(
  path: string,
  body: any,
  method = "POST",
): Promise<T> {
  const r = await apiFetch(path, { method, body: JSON.stringify(body) });
  const p = await r.json();
  if (!r.ok)
    throw new Error(
      typeof p.error === "string"
        ? p.error
        : p.error?.message || "Unable to complete this action.",
    );
  return p;
}
export function useResource<T>(path: string | null, initial: T) {
  const [data, setData] = useState(initial),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(Boolean(path));
  const current = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!path) return;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setError("");
    setLoading(true);
    try {
      const r = await apiFetch(path, { signal: controller.signal });
      const p = await r.json();
      if (!r.ok)
        throw new Error(
          typeof p.error === "string"
            ? p.error
            : p.error?.message || "Unable to load this section.",
        );
      if (!controller.signal.aborted) setData(p);
    } catch (e: any) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) {
        current.current = null;
        setLoading(false);
      }
    }
  }, [path]);
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    // Skip a mount discarded immediately by navigation or Strict Mode.
    let active = true;
    queueMicrotask(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
      current.current?.abort();
    };
  }, [path, refresh]);
  return { data, error, loading, refresh, setData };
}
