export type AuditEntry = {
  id: string;
  timestamp: string;
  action: string;
  category: string;
  details: string;
  source?: string;
  request?: string;
  status?: "Success" | "Failed" | "Info";
};

const STORAGE_KEY = "signal-desk-audit-log-v1";
const CHANGE_EVENT = "signal-desk-audit-log-changed";
const MAX_ENTRIES = 5000;

export function readAuditLog(): AuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value.filter((entry) => entry && typeof entry.timestamp === "string") as AuditEntry[] : [];
  } catch { return []; }
}

export function recordAudit(entry: Omit<AuditEntry, "id" | "timestamp"> & { timestamp?: string }) {
  if (typeof window === "undefined") return;
  const next: AuditEntry = { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`, timestamp: entry.timestamp ?? new Date().toISOString() };
  try {
    const rows = readAuditLog();
    rows.unshift(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX_ENTRIES)));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // If storage is full, keep the audit trail usable by dropping the oldest quarter.
    try {
      const rows = readAuditLog();
      rows.unshift(next);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, Math.floor(MAX_ENTRIES * 0.75))));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch { /* Browser storage unavailable; don't interrupt the user's action. */ }
  }
}

export function truncateAuditLog() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, "[]");
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function auditLogChangeEvent() { return CHANGE_EVENT; }
