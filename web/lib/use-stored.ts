"use client";

import { useCallback, useSyncExternalStore } from "react";

// Nilai awal (initial) harus konstanta di luar komponen agar referensinya stabil.
// State yang disimpan di localStorage perangkat ini. Aman untuk SSR (server memakai nilai awal).
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, initial: T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage tidak tersedia */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = initial;
  if (raw != null) { try { value = JSON.parse(raw) as T; } catch { value = initial; } }
  cache.set(key, { raw, value });
  return value;
}

export function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const subscribe = useCallback((cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; }, []);
  const value = useSyncExternalStore(subscribe, () => read(key, initial), () => initial);
  const set = useCallback((v: T) => {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* abaikan */ }
    listeners.forEach(l => l());
  }, [key]);
  return [value, set];
}
