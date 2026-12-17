import { recordAudit } from "@/lib/audit-log";
import { useSyncExternalStore } from "react";

// Saved stories live in this browser only until the backend is enabled.
const KEY = "signal-desk:saved";
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { cache = []; }
  return cache!;
}
const EMPTY: string[] = [];

export function toggleSaved(id: string) {
  const cur = read();
  const removing = cur.includes(id);
  cache = removing ? cur.filter((x) => x !== id) : [...cur, id];
  localStorage.setItem(KEY, JSON.stringify(cache));
  recordAudit({ category: "Saved reports", action: removing ? "Report unsaved" : "Report saved", details: `${removing ? "Removed report from saved items" : "Added report to saved items"}: ${id}.`, status: "Success" });
  listeners.forEach((l) => l());
}

export function useSaved() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    read,
    () => EMPTY,
  );
}
