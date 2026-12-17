import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { useCveFeed } from "@/lib/useCveFeed";
import { useSaved } from "@/lib/saved";
import { getStorySeverity, getSeverityColor } from "@/lib/report-severity";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Overview - D.A.V.E." }, { name: "description", content: "Live items from your configured RSS feeds." }] }),
  component: Overview,
});
const READ_ARTICLES_KEY = "signal-desk-read-article-ids-v1";
const READ_ARTICLE_URLS_KEY = "signal-desk-read-article-urls-v1";
const READ_STATE_KEY = "signal-desk-read-state-v2";
const READ_STATE_EVENT = "signal-desk-read-state-changed";
type ReadState = { ids: string[]; keys: string[] };
const INVENTORY_KEY = "signal-desk-product-versions-v1";
const EOL_CACHE_KEY = "signal-desk-eol-cache-v1";
type OverviewCycle = { name?: string; cycle?: string; label?: string; eol?: string | boolean | null; eolFrom?: string | boolean | null; isEol?: boolean; eoas?: string | boolean | null; eoasFrom?: string | boolean | null; support?: string | boolean | null; supportFrom?: string | boolean | null; isEoas?: boolean; isMaintained?: boolean };
function getOverviewMetrics() {
  try {
    const inventory = JSON.parse(localStorage.getItem(INVENTORY_KEY) ?? "{}") as { rows?: Array<{ product?: string; version?: string; eolProductName?: string }> };
    const cache = JSON.parse(localStorage.getItem(EOL_CACHE_KEY) ?? "{}") as { catalog?: { products?: Array<{ name?: string; label?: string; slug?: string; uri?: string }> }; products?: Record<string, { cycles?: OverviewCycle[] }> };
    const rows = Array.isArray(inventory.rows) ? inventory.rows.filter((row) => typeof row?.product === "string" && row.product.trim()) : [];
    const normalize = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "").trim();
    const status = (value: unknown) => {
      if (value === true) return "ended";
      if (value === false || value == null || typeof value !== "string" || !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) return "unknown";
      const date = value.length === 7 ? `${value}-01` : value;
      const end = new Date(`${date}T00:00:00Z`).getTime();
      if (end < Date.now()) return "ended";
      if (end - Date.now() <= 180 * 24 * 60 * 60 * 1000) return "soon";
      return "active";
    };
    let amber = 0, red = 0;
    for (const row of rows) {
      const catalog = cache.catalog?.products ?? [];
      const found = catalog.find((item) => normalize(String(item.name ?? item.label ?? item.slug ?? "")) === normalize(String(row.eolProductName || row.product || "")) || normalize(String(item.slug ?? "")) === normalize(String(row.eolProductName || row.product || "")));
      const slug = found?.slug ?? (found?.uri ? found.uri.split("/").filter(Boolean).at(-1) : undefined);
      const cycles = slug ? cache.products?.[slug]?.cycles ?? [] : [];
      const version = String(row.version ?? "").trim();
      const cycle = cycles.find((item) => normalize(String(item.name ?? item.cycle ?? item.label ?? "")) === normalize(version)) ?? cycles.find((item) => version && normalize(version).startsWith(normalize(String(item.name ?? item.cycle ?? item.label ?? "")))) ?? (cycles.length === 1 ? cycles[0] : undefined);
      if (!cycle) continue;
      const eol = status(cycle.eolFrom ?? cycle.eol ?? cycle.isEol);
      const support = status(cycle.eoasFrom ?? cycle.eoas ?? cycle.supportFrom ?? cycle.support ?? cycle.isEoas);
      if (cycle.isMaintained === false || eol === "ended") red++;
      else if (support === "soon" || (support === "ended" && eol !== "ended")) amber++;
    }
    return { products: rows.length, amber, red };
  } catch { return { products: 0, amber: 0, red: 0 }; }
}
function normalizeReadUrl(value: string | undefined): string {
  if (!value) return "";
  try {
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : /^[^/]+\.[^/]+(?:\/|$)/.test(value) ? `https://${value}` : new URL(value, window.location.origin).toString();
    const parsed = new URL(candidate);
    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return value.trim().replace(/^https?:\/\//i, "").split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();
  }
}
function articleReadKeys(article: { id: string; source_id: string; external_id?: string; normalized_url?: string; original_url?: string }): string[] {
  const keys = [`id:${article.id}`];
  const normalized = normalizeReadUrl(article.normalized_url || article.original_url);
  if (normalized) keys.push(`url:${normalized}`);
  const original = normalizeReadUrl(article.original_url);
  if (original && original !== normalized) keys.push(`url:${original}`);
  if (article.external_id) keys.push(`external:${article.source_id}:${article.external_id.trim().toLowerCase()}`);
  return keys;
}
function loadReadState(): ReadState {
  if (typeof window === "undefined") return { ids: [], keys: [] };
  try {
    const current = JSON.parse(window.localStorage.getItem(READ_STATE_KEY) ?? "null") as Partial<ReadState> | null;
    if (current && Array.isArray(current.ids) && Array.isArray(current.keys)) {
      return { ids: current.ids.filter((v): v is string => typeof v === "string"), keys: current.keys.filter((v): v is string => typeof v === "string") };
    }
    // Migrate the read markers written by V34–V39.
    const ids = JSON.parse(window.localStorage.getItem(READ_ARTICLES_KEY) ?? "[]");
    const urls = JSON.parse(window.localStorage.getItem(READ_ARTICLE_URLS_KEY) ?? "[]");
    const legacyIds = Array.isArray(ids) ? ids.filter((v): v is string => typeof v === "string") : [];
    const legacyUrls = Array.isArray(urls) ? urls.filter((v): v is string => typeof v === "string").map((v) => `url:${normalizeReadUrl(v)}`) : [];
    const migrated = { ids: legacyIds, keys: [...new Set(legacyUrls.filter((v) => v !== "url:"))] };
    window.localStorage.setItem(READ_STATE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch { return { ids: [], keys: [] }; }
}
function persistReadState(state: ReadState) {
  try {
    window.localStorage.setItem(READ_STATE_KEY, JSON.stringify(state));
    // Keep legacy keys in sync for compatibility with existing installations/tools.
    window.localStorage.setItem(READ_ARTICLES_KEY, JSON.stringify(state.ids));
    window.localStorage.setItem(READ_ARTICLE_URLS_KEY, JSON.stringify(state.keys.filter((key) => key.startsWith("url:")).map((key) => key.slice(4))));
  } catch { /* browser storage may be unavailable */ }
  window.dispatchEvent(new Event(READ_STATE_EVENT));
}
function Overview() {
  const [readState, setReadState] = useState<ReadState>(loadReadState);
  const readIds = useMemo(() => new Set(readState.ids), [readState.ids]);
  const readKeys = useMemo(() => new Set(readState.keys), [readState.keys]);
  useEffect(() => {
    const sync = () => setReadState(loadReadState());
    window.addEventListener(READ_STATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(READ_STATE_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const feed = useCveFeed();
  const { articles, sources, storyGroups } = feed;
  const cveStats = useMemo(() => {
    const now = new Date();
    const startOfLast24Hours = now.getTime() - 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();
    const idsByPeriod = { today: new Set<string>(), month: new Set<string>(), year: new Set<string>() };
    for (const article of articles) {
      const published = Date.parse(article.published_at);
      if (!Number.isFinite(published) || published > now.getTime()) continue;
      const sourceText = `${article.external_id ?? ""} ${article.title} ${article.summary}`;
      const matches = sourceText.match(/CVE-\d{4}-\d{4,}/gi) ?? [];
      for (const match of matches) {
        const id = match.toUpperCase();
        idsByPeriod.year.add(id);
        if (published >= startOfMonth) idsByPeriod.month.add(id);
        if (published >= startOfLast24Hours) idsByPeriod.today.add(id);
      }
    }
    return { today: idsByPeriod.today.size, month: idsByPeriod.month.size, year: idsByPeriod.year.size };
  }, [articles]);
  const markGroupRead = (articleIds: string[]) => {
    const selected = new Set(articleIds);
    const selectedArticles = articles.filter((article) => selected.has(article.id));
    const current = loadReadState();
    const next: ReadState = {
      ids: [...new Set([...current.ids, ...articleIds])],
      keys: [...new Set([...current.keys, ...selectedArticles.flatMap(articleReadKeys)])],
    };
    persistReadState(next);
    setReadState(next);
  };
  const saved = useSaved();
  const [eolMetrics, setEolMetrics] = useState({ products: 0, amber: 0, red: 0 });
  useEffect(() => {
    const load = () => setEolMetrics(getOverviewMetrics());
    load();
    window.addEventListener("storage", load);
    window.addEventListener("signal-desk-products-changed", load);
    window.addEventListener("signal-desk-eol-cache-updated", load);
    return () => { window.removeEventListener("storage", load); window.removeEventListener("signal-desk-products-changed", load); window.removeEventListener("signal-desk-eol-cache-updated", load); };
  }, []);
  const markAllAsRead = () => markGroupRead(latest.flatMap((group) => group.article_ids));
  const stats = [{ label: "Reports", value: articles.length }, { label: "Feeds", value: sources.length }, { label: "Saved", value: saved.length }];
  const unreadGroups = storyGroups.filter((group) => group.article_ids.some((id) => {
    const article = articles.find((item) => item.id === id);
    if (!article) return !readIds.has(id);
    const keys = articleReadKeys(article);
    return !readIds.has(id) && !keys.some((key) => readKeys.has(key));
  }));
  const latest = [...unreadGroups].sort((a, b) => {
    const at = Math.max(...a.article_ids.map((id) => Date.parse(articles.find((x) => x.id === id)?.published_at ?? "") || 0));
    const bt = Math.max(...b.article_ids.map((id) => Date.parse(articles.find((x) => x.id === id)?.published_at ?? "") || 0));
    return bt - at;
  });
  const sourceName = (id: string) => sources.find((s) => s.id === id)?.name ?? id;
  return <>
    <PageHeader title="Overview" description="New reports from your configured RSS feeds. Mark reports as read to clear them from this page." />
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-2xl font-semibold">{cveStats.today}</div><div className="text-xs text-muted-foreground">Imported CVE's last 24 hours</div></div>
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-2xl font-semibold">{cveStats.month}</div><div className="text-xs text-muted-foreground">Imported CVEs this month <span className="opacity-70">(from the 1st)</span></div></div>
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-2xl font-semibold">{cveStats.year}</div><div className="text-xs text-muted-foreground">Imported CVEs this year <span className="opacity-70">(from January 1)</span></div></div>
    </div>
    <p className="-mt-2 mb-4 text-xs text-muted-foreground">Counts are unique CVE identifiers found in the reports currently available in your feed.</p>
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">{stats.map((s) => <div key={s.label} className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{s.value}</div><div className="text-xs text-muted-foreground">{s.label}</div></div>)}</div>
    <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{eolMetrics.products}</div><div className="text-xs text-muted-foreground">Total products in My Environment</div></div>
      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3"><div className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-300">{eolMetrics.amber}</div><div className="text-xs text-amber-800 dark:text-amber-200">Active support ending soon</div></div>
      <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3"><div className="font-mono text-2xl font-semibold text-red-700 dark:text-red-300">{eolMetrics.red}</div><div className="text-xs text-red-800 dark:text-red-200">End of Support / EOL</div></div>
    </div>
    {feed.error && <p role="alert" className="mb-4 text-sm text-destructive">{feed.error}</p>}
    <div><section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">New Reports ({latest.length})</h2><div className="flex items-center gap-3"><button type="button" onClick={markAllAsRead} disabled={latest.length === 0} className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">Mark all as read</button><Link to="/all-reports" className="text-xs font-medium text-primary hover:underline">View all →</Link></div></div>
      <div className="divide-y rounded-lg border bg-card">{latest.map((g) => { const groupArticles = g.article_ids.map((id) => articles.find((a) => a.id === id)).filter((a) => a !== undefined); const newest = [...groupArticles].sort((a,b) => b.published_at.localeCompare(a.published_at))[0]; return <div key={g.id} className="flex flex-wrap items-start gap-2 border-l-4 p-3" style={{ borderLeftColor: getSeverityColor(getStorySeverity(g, articles)) }}><div className="min-w-0 flex-1">{newest?.original_url ? <a href={newest.original_url} target="_blank" rel="noreferrer" className="font-medium leading-snug hover:text-primary hover:underline">{g.headline}</a> : <span className="font-medium leading-snug">{g.headline}</span>}<div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">{[...new Set(groupArticles.map((a) => sourceName(a.source_id)))].map((n) => <span key={n} className="rounded-full border px-2 py-0.5">{n}</span>)}{newest && <span>{new Date(newest.published_at).toLocaleString()}</span>}</div></div><button type="button" onClick={() => markGroupRead(g.article_ids)} className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted" aria-label={`Mark ${g.headline} as read`}><CheckCheck className="size-3.5" /> Mark as read</button></div>; })}
      {!feed.loading && latest.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No new reports. New items from RSS refreshes will appear here until you mark them as read. All reports remain available on All Reports.</p>}</div></section>

    </div>
  </>;
}
