import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { auditLogChangeEvent, readAuditLog, truncateAuditLog, type AuditEntry } from "@/lib/audit-log";
import { PaginationControls, type PageSize } from "@/components/PaginationControls";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/audit-log")({
  head: () => meta("Audit Log", "Read-only audit trail of changes and feed refresh activity in D.A.V.E."),
  component: AuditLog,
});

function AuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [search, setSearch] = useState("");
  const [categoryAction, setCategoryAction] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  useEffect(() => {
    const load = () => setEntries(readAuditLog());
    load();
    window.addEventListener(auditLogChangeEvent(), load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(auditLogChangeEvent(), load); window.removeEventListener("storage", load); };
  }, []);
  const filtered = useMemo(() => {
    // Older versions logged every imported report separately. Hide those legacy rows as well as stopping new per-item rows.
    const operationalEntries = entries.filter((entry) => entry.category !== "Report import");
    const query = search.trim().toLocaleLowerCase();
    return operationalEntries.filter((entry) => {
      const matchesCategory = categoryAction === "all" || entry.category === categoryAction || entry.action === categoryAction;
      const matchesSearch = !query || [entry.timestamp, entry.category, entry.action, entry.details, entry.source, entry.request, entry.status].filter(Boolean).join(" ").toLocaleLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [entries, search, categoryAction]);
  const pageEntries = useMemo(() => { const start = pageSize === "all" ? 0 : (page - 1) * pageSize; return pageSize === "all" ? filtered : filtered.slice(start, start + pageSize); }, [filtered, page, pageSize]);
  const categoryActionOptions = useMemo(() => [...new Set(entries.filter((entry) => entry.category !== "Report import").flatMap((entry) => [entry.category, entry.action]).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [entries]);
  const dateFormat = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" }).format(date);
  };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><PageHeader title="Audit Log" description="Read-only record of configuration changes, feed requests, imports, inventory changes, report tags, and refresh errors." /><button type="button" onClick={() => { if (window.confirm("Truncate the audit log? This permanently removes all currently stored audit records.")) { truncateAuditLog(); setPage(1); } }} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium text-destructive hover:bg-destructive/10"><Trash2 className="size-4"/> Truncate log</button></div>
    <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
      <ShieldCheck className="mt-0.5 size-5 shrink-0" />
      <p>Entries are displayed newest first and cannot be edited or deleted from this page. The log is stored in this browser's local storage and is limited to the most recent 5,000 entries; it is useful for operational history but is not a tamper-proof, centralized audit trail.</p>
    </div>
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,20rem)]">
        <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search audit log…" aria-label="Search audit log" className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></label>
        <label className="block text-sm"><span className="sr-only">Filter by Category / action</span><select aria-label="Filter by Category / action" value={categoryAction} onChange={(event) => { setCategoryAction(event.target.value); setPage(1); }} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="all">All categories / actions</option>{categoryActionOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{filtered.length} audit record{filtered.length === 1 ? "" : "s"}{search.trim() || categoryAction !== "all" ? ` (filtered from ${entries.filter((entry) => entry.category !== "Report import").length})` : ""}</p>
      <div className="rounded-md border">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <colgroup><col className="w-[16%]"/><col className="w-[17%]"/><col className="w-[11%]"/><col className="w-[20%]"/><col className="w-[27%]"/><col className="w-[9%]"/></colgroup>
          <thead className="border-b bg-muted text-[10px] uppercase tracking-wide text-muted-foreground sm:text-xs"><tr><th className="p-1.5 sm:p-2">Date &amp; time</th><th className="p-1.5 sm:p-2">Category / action</th><th className="p-1.5 sm:p-2">Source</th><th className="p-1.5 sm:p-2">Exact API / feed call</th><th className="p-1.5 sm:p-2">Details</th><th className="p-1.5 sm:p-2">Result</th></tr></thead>
          <tbody className="divide-y">{pageEntries.map((entry) => <tr key={entry.id} className="align-top"><td className="break-words p-1.5 font-mono text-[10px] sm:p-2 sm:text-xs">{dateFormat(entry.timestamp)}</td><td className="break-words p-1.5 sm:p-2"><div className="font-medium">{entry.action}</div><div className="mt-1 break-words text-[10px] text-muted-foreground sm:text-xs">{entry.category}</div></td><td className="break-words p-1.5 sm:p-2">{entry.source || "—"}</td><td className="break-all p-1.5 font-mono text-[10px] sm:p-2 sm:text-xs">{entry.request || "—"}</td><td className="whitespace-pre-wrap break-words p-1.5 sm:p-2">{entry.details}</td><td className="break-words p-1.5 sm:p-2"><span className={`inline-flex max-w-full rounded border px-1 py-0.5 text-[10px] sm:px-2 sm:text-xs ${entry.status === "Failed" ? "border-destructive/40 text-destructive" : entry.status === "Success" ? "border-green-600/30 text-green-700 dark:text-green-400" : "text-muted-foreground"}`}>{entry.status || "Info"}</span></td></tr>)}
          {!filtered.length && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">{entries.some((entry) => entry.category !== "Report import") ? "No audit records match your filters." : "No audit events have been recorded yet. New feed activity and changes will appear here."}</td></tr>}</tbody>
        </table>
      </div>
      <PaginationControls total={filtered.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </section>
  </div>;
}
