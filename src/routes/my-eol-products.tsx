import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, CalendarClock, CheckCircle2, CircleHelp, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { meta } from "@/lib/meta";
import { recordAudit } from "@/lib/audit-log";

export const Route = createFileRoute("/my-eol-products")({
  head: () => meta("My EoL Products", "End-of-life and support dates for products in your inventory."),
  component: MyEolProducts,
});

type InventoryRow = { product: string; version: string; eolProductName?: string };
type ApiProduct = { name?: string; label?: string; slug?: string; product?: string; uri?: string };
type ApiCycle = {
  name?: string; cycle?: string; label?: string; releaseDate?: string | boolean | null;
  latest?: string | { name?: string; version?: string; date?: string; link?: string } | null; latestRelease?: string | null; latestVersion?: string | null;
  latestUrl?: string | null; latestReleaseUrl?: string | null; releaseNotesUrl?: string | null; link?: string | null;
  isEoas?: boolean; isEol?: boolean; isMaintained?: boolean;
  eol?: string | boolean | null; support?: string | boolean | null;
  extendedSupport?: string | boolean | null; eoas?: string | boolean | null; eoes?: string | boolean | null;
  supportFrom?: string | boolean | null; eolFrom?: string | boolean | null; eoasFrom?: string | boolean | null; eoesFrom?: string | boolean | null;
};
type CachedProduct = { slug: string; name: string; fetchedAt: string; cycles: ApiCycle[]; url: string };
type Cache = { products: Record<string, CachedProduct>; catalog?: { fetchedAt: string; products: ApiProduct[] } };
type DisplayRow = { inventory: InventoryRow; data?: CachedProduct; cycle?: ApiCycle; issue?: string };
const INVENTORY_KEY = "signal-desk-product-versions-v1";
const CACHE_KEY = "signal-desk-eol-cache-v1";
const API = "https://endoflife.date/api/v1";

function readInventory(): InventoryRow[] {
  try { const value = JSON.parse(localStorage.getItem(INVENTORY_KEY) || "{}"); return Array.isArray(value.rows) ? value.rows.filter((r: any) => r && typeof r.product === "string" && r.product.trim()).map((r: any) => ({ product: r.product.trim(), version: String(r.version ?? "").trim(), eolProductName: String(r.eolProductName ?? "").trim() })) : []; } catch { return []; }
}
function readCache(): Cache { try { const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); return { products: parsed.products && typeof parsed.products === "object" ? parsed.products : {}, catalog: parsed.catalog }; } catch { return { products: {} }; } }
function saveCache(cache: Cache) { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); }
function asDate(value: unknown): string | null { if (typeof value !== "string" || !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) return null; return value; }
function dateField(cycle: ApiCycle, fields: (keyof ApiCycle)[]): string | boolean | null {
  // Prefer an actual date over a boolean flag, because some API shapes include both
  // (for example, `support: true` alongside a dated `eoas` field).
  for (const field of fields) { const value = cycle[field]; if (typeof value === "string" && value.trim()) return value; }
  for (const field of fields) { const value = cycle[field]; if (typeof value === "boolean") return value; }
  return null;
}
function fmtDate(value: unknown): string { const date = asDate(value); if (!date) return value === true ? "Ended (date not specified)" : value === false ? "No date published / not applicable" : "Not provided"; const d = new Date(`${date.length === 7 ? date + "-01" : date}T00:00:00`); return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(d) + (date.length === 7 ? " (month only)" : date.length === 4 ? " (year only)" : ""); }
type LifecycleStatus = { label: string; className: string };
const STATUS_GREEN = "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300";
const STATUS_AMBER = "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
const STATUS_RED = "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300";
const STATUS_UNKNOWN = "border-muted bg-muted text-muted-foreground";
const WARNING_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
function statusFor(value: unknown): LifecycleStatus {
  const date = asDate(value);
  if (value === true) return { label: "Ended · date unknown", className: STATUS_RED };
  if (value === false || value == null) return { label: "Unknown", className: STATUS_UNKNOWN };
  if (!date) return { label: "Unknown", className: STATUS_UNKNOWN };
  const end = new Date(`${date.length === 7 ? date + "-01" : date}T00:00:00Z`).getTime();
  const now = Date.now();
  if (end < now) return { label: "Ended", className: STATUS_RED };
  if (end - now <= WARNING_WINDOW_MS) return { label: "Ending soon", className: STATUS_AMBER };
  return { label: "Active", className: STATUS_GREEN };
}
function activeSupportStatus(supportValue: unknown, eolValue: unknown): LifecycleStatus {
  const support = statusFor(supportValue);
  const eol = statusFor(eolValue);
  // Active support can end before security support. Treat that transition as a warning
  // rather than implying the entire release cycle is already unsupported.
  if ((support.label === "Ended" || support.label.startsWith("Ended ·")) && eol.label !== "Ended" && !eol.label.startsWith("Ended ·")) {
    return { label: "Active support ended", className: STATUS_AMBER };
  }
  return support;
}
function overallStatus(eolValue: unknown, isMaintained?: boolean): LifecycleStatus {
  const status = statusFor(eolValue);
  if (isMaintained === false) return { label: "End of life", className: STATUS_RED };
  if (status.label === "Ended" || status.label.startsWith("Ended ·")) return { label: "End of life", className: STATUS_RED };
  if (status.label === "Ending soon") return { label: "Ending soon", className: STATUS_AMBER };
  if (status.label === "Active") return { label: "Supported", className: STATUS_GREEN };
  return status;
}
function normalize(s: string) { return s.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "").trim(); }
function getCycleName(c: ApiCycle) { return String(c.name ?? c.cycle ?? c.label ?? ""); }
function getEol(c: ApiCycle) { return dateField(c, ["eolFrom", "eol", "isEol"]); }
function getSupport(c: ApiCycle) { return dateField(c, ["eoasFrom", "eoas", "supportFrom", "support", "isEoas"]); }
function getLatestName(c: ApiCycle): string {
  if (c.latest && typeof c.latest === "object") return String(c.latest.name ?? c.latest.version ?? "").trim();
  return String(c.latest ?? c.latestRelease ?? c.latestVersion ?? "").trim();
}
function getLatestLink(c: ApiCycle): string | undefined {
  const candidates = [c.latest && typeof c.latest === "object" ? c.latest.link : undefined, c.latestUrl, c.latestReleaseUrl, c.releaseNotesUrl, c.link];
  return candidates.find((v) => typeof v === "string" && /^https?:\/\//i.test(v)) as string | undefined;
}
function getExtended(c: ApiCycle) { return dateField(c, ["eoesFrom", "eoes", "extendedSupport"]); }
function getPayload(json: any): any { return json?.result ?? json?.data ?? json; }
function catalogSlug(item: ApiProduct): string {
  const fromUri = typeof item.uri === "string" ? item.uri.match(/\/products\/([^/?#]+)\/?(?:[?#].*)?$/i)?.[1] : undefined;
  return String(item.slug ?? item.product ?? fromUri ?? "").trim();
}
function catalogMatches(item: ApiProduct, name: string): boolean {
  const target = normalize(name);
  return [item.name, item.label, item.slug, item.product, catalogSlug(item)].some((value) => normalize(String(value ?? "")) === target);
}
function catalogUri(item: ApiProduct, slug: string): string {
  if (typeof item.uri === "string" && /^https:\/\/endoflife\.date\/api\/v1\/products\/[^?#]+$/i.test(item.uri)) return item.uri;
  return `${API}/products/${encodeURIComponent(slug)}`;
}
function extractCycles(payload: any): ApiCycle[] {
  const candidates = [payload, payload?.result, payload?.data, payload?.result?.data];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as ApiCycle[];
    if (Array.isArray(candidate?.releases)) return candidate.releases as ApiCycle[];
    if (Array.isArray(candidate?.cycles)) return candidate.cycles as ApiCycle[];
    if (Array.isArray(candidate?.items)) return candidate.items as ApiCycle[];
  }
  return [];
}

async function fetchEolJson(url: string, label: string): Promise<any> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    recordAudit({ category: "Lifecycle API request", action: "EndOfLife.date API call succeeded", source: "EndOfLife.date", request: url, details: `${label} request succeeded.`, status: "Success" });
    return payload;
  } catch (error) {
    recordAudit({ category: "Lifecycle API request", action: "EndOfLife.date API call failed", source: "EndOfLife.date", request: url, details: `${label} request failed: ${error instanceof Error ? error.message : "Unknown error"}`, status: "Failed" });
    throw error;
  }
}

function MyEolProducts() {
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [cache, setCache] = useState<Cache>({ products: {} });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  useEffect(() => { setInventory(readInventory()); setCache(readCache()); }, []);
  useEffect(() => { const reload = () => setInventory(readInventory()); window.addEventListener("storage", reload); window.addEventListener("signal-desk-products-changed", reload); return () => { window.removeEventListener("storage", reload); window.removeEventListener("signal-desk-products-changed", reload); }; }, []);

  async function refreshData() {
    setLoading(true); setError(""); setMessage("");
    try {
      let next: Cache = readCache();
      const uniqueNames = [...new Set(inventory.map((r) => (r.eolProductName || r.product).trim()).filter(Boolean))];
      if (!uniqueNames.length) throw new Error("Upload an Excel inventory with Product and Version columns in Settings first.");
      // Fetch the catalog once per manual refresh, then resolve product names to official slugs.
      const catalogPayload = getPayload(await fetchEolJson(`${API}/products`, "Product catalog"));
      const catalog: ApiProduct[] = Array.isArray(catalogPayload) ? catalogPayload : Array.isArray(catalogPayload?.products) ? catalogPayload.products : Array.isArray(catalogPayload?.result) ? catalogPayload.result : Array.isArray(catalogPayload?.items) ? catalogPayload.items : [];
      if (!catalog.length) throw new Error("The API returned an unexpected product catalog response.");
      next.catalog = { fetchedAt: new Date().toISOString(), products: catalog };
      const matched: { slug: string; name: string; uri: string }[] = [];
      const unmatched: string[] = [];
      for (const name of uniqueNames) {
        const exact = catalog.find((item) => catalogMatches(item, name));
        const slug = exact ? catalogSlug(exact) : "";
        if (!exact || !slug) { unmatched.push(name); continue; }
        if (!matched.some((item) => item.slug === slug)) {
          matched.push({ slug, name: String(exact.name ?? exact.label ?? name), uri: catalogUri(exact, slug) });
        }
      }
      // The catalog's `uri` is the canonical endpoint for each product. Fetch that endpoint
      // for every matched product on each manual refresh, then match inventory versions to cycles.
      for (const item of matched) {
        let rawPayload: any;
        try { rawPayload = await fetchEolJson(item.uri, `Lifecycle data for ${item.name}`); }
        catch (error) {
          if (error instanceof Error && error.message.includes("HTTP 404")) { unmatched.push(item.name); continue; }
          throw new Error(`Could not fetch ${item.name}: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
        const payload = getPayload(rawPayload);
        const rawCycles = extractCycles(payload);
        if (!rawCycles.length) {
          throw new Error(`The EndOfLife.date response for ${item.name} did not contain any release cycles. Check the API response and the Audit Log request URL.`);
        }
        next.products[item.slug] = { slug: item.slug, name: String(payload?.name ?? payload?.label ?? item.name), fetchedAt: new Date().toISOString(), cycles: rawCycles, url: `https://endoflife.date/${item.slug}` };
      }
      next.catalog = { fetchedAt: new Date().toISOString(), products: catalog };
      const slugs = matched.map((item) => item.slug);
      saveCache(next); setCache(next); window.dispatchEvent(new Event("signal-desk-eol-cache-updated"));
      recordAudit({ category: "Lifecycle refresh", action: "My EoL Products refresh succeeded", source: "EndOfLife.date", details: `Lifecycle refresh completed for ${slugs.length} matched product(s); ${unmatched.length} unmatched product(s).`, status: "Success" });
      setMessage(`Lifecycle data refreshed for ${slugs.length - unmatched.length < 0 ? 0 : slugs.length} product${slugs.length === 1 ? "" : "s"}.${unmatched.length ? ` Not matched: ${[...new Set(unmatched)].join(", ")}.` : ""}`);
    } catch (e) { const message = e instanceof Error ? e.message : "Could not refresh EndOfLife.date data. Existing cached data is preserved."; recordAudit({ category: "Lifecycle refresh", action: "My EoL Products refresh failed", source: "EndOfLife.date", details: message, status: "Failed" }); setError(message); setCache(readCache()); }
    finally { setLoading(false); }
  }

  const rows: DisplayRow[] = useMemo(() => [...inventory].sort((a, b) => a.product.localeCompare(b.product, undefined, { sensitivity: "base" }) || a.version.localeCompare(b.version, undefined, { numeric: true, sensitivity: "base" })).map((item) => {
    const catalog = cache.catalog?.products ?? [];
    const found = catalog.find((x) => catalogMatches(x, item.eolProductName || item.product));
    const slug = found ? catalogSlug(found) : "";
    const data = slug ? cache.products[slug] : undefined;
    if (!cache.catalog) return { inventory: item, issue: "Not checked yet — click Refresh data" };
    if (!slug) return { inventory: item, issue: "Product not matched in EndOfLife.date" };
    if (!data) return { inventory: item, issue: "Lifecycle data not loaded — click Refresh data" };
    const version = item.version.trim();
    const cycle = data.cycles.find((c) => normalize(getCycleName(c)) === normalize(version)) ?? data.cycles.find((c) => version && (normalize(version).startsWith(normalize(getCycleName(c)) + "") && normalize(getCycleName(c)).length >= 1)) ?? (data.cycles.length === 1 ? data.cycles[0] : undefined);
    return { inventory: item, data, cycle, issue: cycle ? undefined : version ? `No exact release cycle match for version ${version}` : "No version supplied in inventory" };
  }), [inventory, cache]);
  const visibleRows = rows.filter((row) => filter === "all" || (filter === "unknown" ? !!row.issue : filter === "ended" ? [getSupport(row.cycle ?? {}), getEol(row.cycle ?? {}), getExtended(row.cycle ?? {})].some((v) => statusFor(v).label === "Ended" || statusFor(v).label.startsWith("Ended ·")) : filter === "upcoming" ? [getSupport(row.cycle ?? {}), getEol(row.cycle ?? {}), getExtended(row.cycle ?? {})].some((v) => statusFor(v).label === "Ending soon" || statusFor(v).label === "Upcoming") : true));
  const lastUpdated = Object.values(cache.products).map((x) => x.fetchedAt).sort().at(-1);

  return <>
    <PageHeader title="My EoL Products" description="Support and security lifecycle dates for the products and versions in your Excel inventory." />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-start gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><CalendarClock className="size-5" /></div><div><h2 className="font-semibold">On-demand lifecycle lookup</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">No API requests are made when this page opens. Refresh manually to retrieve product lifecycle data; results are cached in this browser until you refresh again.</p>{lastUpdated && <p className="mt-1 text-xs text-muted-foreground">Last cached update: {new Date(lastUpdated).toLocaleString()}</p>}</div></div>
      <button type="button" disabled={loading || inventory.length === 0} onClick={() => void refreshData()} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />{loading ? "Refreshing…" : "Refresh data"}</button>
    </div>
    {inventory.length === 0 ? <div className="rounded-lg border border-dashed bg-card p-8 text-center"><ShieldCheck className="mx-auto mb-3 size-8 text-muted-foreground" /><h2 className="font-semibold">No product inventory found</h2><p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">Upload an Excel file with Product and Version columns in Settings to start tracking support and security dates.</p></div> : <>
      <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{inventory.length}</div><div className="text-xs text-muted-foreground">Inventory rows</div></div><div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{rows.filter((r) => r.cycle && [getSupport(r.cycle), getEol(r.cycle), getExtended(r.cycle)].some((v) => statusFor(v).label === "Ended" || statusFor(v).label.startsWith("Ended ·"))).length}</div><div className="text-xs text-muted-foreground">Rows with ended lifecycle phase</div></div><div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{rows.filter((r) => r.issue).length}</div><div className="text-xs text-muted-foreground">Needs review / unmatched</div></div></div>
      <div className="mb-4 flex flex-wrap items-center gap-3"><label htmlFor="eol-filter" className="text-sm font-medium">Show</label><select id="eol-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="all">All inventory</option><option value="ended">Support phase ended</option><option value="upcoming">Upcoming dates</option><option value="unknown">Unknown / needs review</option></select><span className="text-sm text-muted-foreground">{visibleRows.length} of {rows.length} rows</span></div>
      {error && <p role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}
      {message && <p role="status" className="mb-4 flex items-start gap-2 rounded-md border border-green-500/30 bg-green-500/5 p-3 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />{message}</p>}
      <div className="space-y-3">{visibleRows.map((row, i) => { const cycle = row.cycle; const activeSupport = getSupport(cycle ?? {}); const securitySupport = getEol(cycle ?? {}); const supportStatus = activeSupportStatus(activeSupport, securitySupport); const eolStatus = statusFor(securitySupport); const releaseDate = cycle?.releaseDate; const latest = getLatestName(cycle ?? {}); const latestDate = cycle?.latest && typeof cycle.latest === "object" ? cycle.latest.date : undefined; const latestUrl = getLatestLink(cycle ?? {}); const overall = overallStatus(securitySupport, cycle?.isMaintained); const phases = [{ label: "Active support", value: activeSupport, status: supportStatus }, { label: "Security support / EOL", value: securitySupport, status: eolStatus }, ...(getExtended(cycle ?? {}) != null ? [{ label: "Extended support", value: getExtended(cycle ?? {}), status: statusFor(getExtended(cycle ?? {})) }] : [])]; return <article key={`${row.inventory.product}-${row.inventory.version}-${i}`} className="rounded-lg border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{row.inventory.product} <span className="font-normal text-muted-foreground">{row.inventory.version || "(version not supplied)"}</span></h2>{row.data && <p className="mt-1 text-xs text-muted-foreground">Matched to {row.inventory.eolProductName || row.data.name} · cycle {cycle ? getCycleName(cycle) : "—"}</p>}</div><div className="flex flex-wrap items-center gap-2">{!row.issue && <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${overall.className}`}>{overall.label}</span>}{row.data && <a href={row.data.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">Lifecycle source <ExternalLink className="size-3.5" /></a>}</div></div>{row.issue ? <p className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm"><CircleHelp className="mt-0.5 size-4 shrink-0 text-amber-600" />{row.issue}</p> : <><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Released</div><div className="mt-1 text-sm font-medium">{fmtDate(releaseDate)}</div></div><div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">Latest release</div><div className="mt-1 text-sm font-medium">{latest ? <>{latestUrl ? <a className="text-primary hover:underline" href={latestUrl} target="_blank" rel="noreferrer">{latest} <ExternalLink className="inline size-3" /></a> : latest}{latestDate ? <div className="mt-1 text-xs text-muted-foreground">{fmtDate(latestDate)}</div> : null}</> : "Not provided"}</div></div>{phases.map((phase) => <div key={phase.label} className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{phase.label}</div><div className="mt-1 text-sm font-medium">{fmtDate(phase.value)}</div><span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-xs ${phase.status.className}`}>{phase.status.label}</span></div>)}</div></>}</article>; })}</div>
      <div className="mt-4 flex flex-wrap gap-3 text-xs"><span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 ${STATUS_GREEN}`}>Green · Supported / current</span><span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 ${STATUS_AMBER}`}>Orange · Warning / support transition / within 6 months</span><span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 ${STATUS_RED}`}>Red · End of life / unsupported</span></div>
      <p className="mt-3 text-xs text-muted-foreground">Lifecycle dates and latest release information are maintained by EndOfLife.date. Warning status uses a 180-day window. Some products do not publish every field; boolean lifecycle values are shown as status flags when no date is available. Confirm critical decisions against the vendor's policy.</p>
    </>}
  </>;
}
