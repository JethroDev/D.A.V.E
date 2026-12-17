import { recordAudit } from "@/lib/audit-log";
import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2, RefreshCw, Check, X } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { SOURCE_TYPE_LABEL } from "@/lib/sample-data";
import { getRssSourceRefreshInfo, REFRESH_INTERVAL_OPTIONS, refreshRssSource, removeRssSource, saveRssSources, useCveFeed } from "@/lib/useCveFeed";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/sources")({ head: () => meta("Sources", "Manage RSS feeds connected to D.A.V.E."), component: Sources });
function Sources() {
  const { articles, sources, loading, error, refreshingSources, refresh } = useCveFeed();
  const refreshInfo = getRssSourceRefreshInfo();
  async function refreshOne(id: string) { await refreshRssSource(id); }
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [formError, setFormError] = useState("");
  function addSource(e: FormEvent) {
    e.preventDefault(); setFormError("");
    let parsed: URL;
    try { parsed = new URL(url.trim()); } catch { setFormError("Enter a valid feed URL."); return; }
    if (!(["https:", "http:"].includes(parsed.protocol))) { setFormError("Feed URL must start with http:// or https://."); return; }
    if (sources.some((s) => s.feed_url?.replace(/\/$/, "") === parsed.toString().replace(/\/$/, ""))) { setFormError("That feed URL has already been added."); return; }
    const sourceName = name.trim() || parsed.hostname;
    const added = { id: `rss-${Date.now()}`, name: sourceName, type: "rss" as const, homepage_url: `${parsed.protocol}//${parsed.host}/`, feed_url: parsed.toString(), is_active: true, origin: "imported" as const, refresh_interval: "4h" as const };
    saveRssSources([...sources, added]);
    recordAudit({ category: "Feed configuration", action: "Feed added", source: sourceName, request: parsed.toString(), details: `Added and enabled RSS feed ${sourceName}.`, status: "Success" });
    setName(""); setUrl(""); refresh();
  }
  async function toggleSource(id: string, isActive: boolean) {
    const source = sources.find((item) => item.id === id);
    saveRssSources(sources.map((item) => item.id === id ? { ...item, is_active: isActive } : item));
    if (source) recordAudit({ category: "Feed configuration", action: isActive ? "Feed enabled" : "Feed disabled", source: source.name, request: source.feed_url ?? undefined, details: `${source.name} was ${isActive ? "enabled; an immediate refresh of this feed was started" : "disabled"}.`, status: "Success" });
    if (isActive) await refreshOne(id);
  }
  function removeSource(id: string) {
    const source = sources.find((item) => item.id === id);
    if (!source) return;
    const confirmed = window.confirm(`Delete the feed "${source.name}"? This removes it from configured sources. Existing imported reports will be kept.`);
    if (!confirmed) return;
    const removed = removeRssSource(id);
    if (removed) recordAudit({ category: "Feed configuration", action: "Feed removed", source: removed.name, request: removed.feed_url ?? undefined, details: `Removed feed ${removed.name} from configured sources. Existing imported reports are not deleted by this action.`, status: "Success" });
  }
  return <>
    <PageHeader title="Sources" description="Add and manage RSS feeds used by D.A.V.E." />
    <form onSubmit={addSource} className="mb-5 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <label className="block text-sm font-medium">Feed name <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Security news" className="mt-1 h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>
      <label className="block text-sm font-medium">RSS feed URL <input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/feed.xml" className="mt-1 h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>
      <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Plus className="size-4"/> Add feed</button>
      {formError && <p role="alert" className="text-sm text-destructive sm:col-span-3">{formError}</p>}
      <p className="text-xs text-muted-foreground sm:col-span-3">Choose a refresh schedule per source. Manual sources only refresh when you request it; scheduled refreshes run while D.A.V.E. is open.</p>
    </form>
    <div className="mb-3 flex items-center justify-between gap-3 text-sm text-muted-foreground"><span>{loading ? "Checking feeds…" : error ?? `${sources.length} RSS feed${sources.length === 1 ? "" : "s"} configured`}</span><button onClick={refresh} className="inline-flex items-center gap-1 rounded border px-3 py-1.5 hover:bg-muted"><RefreshCw className="size-3.5"/> Refresh all</button></div>
    <div className="overflow-x-auto rounded-lg border bg-card"><table className="w-full text-sm"><thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="p-3">Source</th><th className="p-3">Type</th><th className="p-3">Reports</th><th className="p-3">Connection</th><th className="p-3">Refresh frequency</th><th className="p-3">Last successful refresh</th><th className="p-3">Action</th></tr></thead>
      <tbody className="divide-y">{[...sources].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((s) => { const count = articles.filter((a) => a.source_id === s.id).length; const refreshed = refreshInfo[s.id]?.lastSuccessAt; return <tr key={s.id}><td className="p-3 font-medium">{s.name}<div className="break-all font-mono text-[11px] font-normal text-muted-foreground">{s.feed_url}</div></td><td className="p-3"><span className="rounded border px-1.5 py-0.5 font-mono text-[11px]">{SOURCE_TYPE_LABEL[s.type]}</span></td><td className="p-3 font-mono">{count}</td><td className="p-3 text-xs text-muted-foreground">{refreshingSources.includes(s.id) ? <span className="inline-flex items-center gap-1.5 text-primary"><RefreshCw className="size-3.5 animate-spin"/> Retrieving data…</span> : loading && !refreshingSources.length ? "Checking…" : refreshInfo[s.id]?.error ? "Refresh failed" : count ? "Connected" : error ? "Check feed URL" : "No entries"}</td><td className="p-3"><select aria-label={`Refresh frequency for ${s.name}`} value={s.refresh_interval ?? "4h"} onChange={(event) => { const interval = event.target.value as NonNullable<typeof s.refresh_interval>; saveRssSources(sources.map((item) => item.id === s.id ? { ...item, refresh_interval: interval } : item)); recordAudit({ category: "Feed configuration", action: "Feed refresh frequency changed", source: s.name, request: s.feed_url ?? undefined, details: `Refresh frequency set to ${REFRESH_INTERVAL_OPTIONS.find((option) => option.value === interval)?.label ?? interval}.`, status: "Success" }); }} className="h-9 rounded-md border bg-background px-2 text-xs">{REFRESH_INTERVAL_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td><td className="p-3 text-xs text-muted-foreground">{!s.is_active ? <span className="font-medium text-muted-foreground">Disabled</span> : refreshed ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(refreshed)) : "Never refreshed"}{s.is_active && refreshInfo[s.id]?.error && <div className="text-destructive">{refreshInfo[s.id].error}</div>}</td><td className="p-3"><div className="flex items-center gap-2"><button aria-label={`Enable ${s.name}`} title={s.is_active ? "Feed is enabled" : "Enable feed"} disabled={s.is_active} onClick={() => void toggleSource(s.id, true)} className={`inline-flex items-center justify-center rounded border p-2 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 ${s.is_active ? "text-muted-foreground" : "text-green-600"}`}><Check className="size-4"/></button><button aria-label={`Disable ${s.name}`} title={!s.is_active ? "Feed is disabled" : "Disable feed"} disabled={!s.is_active} onClick={() => void toggleSource(s.id, false)} className={`inline-flex items-center justify-center rounded border p-2 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 ${!s.is_active ? "text-muted-foreground" : "text-red-600"}`}><X className="size-4"/></button><button aria-label={`Refresh ${s.name}`} title="Refresh feed" disabled={!s.is_active || refreshingSources.includes(s.id)} onClick={() => void refreshOne(s.id)} className="inline-flex items-center gap-1 rounded border px-2 py-1.5 hover:bg-muted disabled:opacity-50"><RefreshCw className={`size-3.5 ${refreshingSources.includes(s.id) ? "animate-spin" : ""}`}/> Refresh</button><button aria-label={`Delete ${s.name}`} title="Delete feed" onClick={() => removeSource(s.id)} className="inline-flex items-center gap-1 rounded border px-2 py-1.5 text-destructive hover:bg-destructive/10"><Trash2 className="size-3.5"/> Delete</button></div></td></tr>; })}
      {sources.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No RSS feeds yet. Add one above.</td></tr>}</tbody></table></div>
  </>;
}
