import { Fragment, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PaginationControls, type PageSize } from "@/components/PaginationControls";
import { useCveFeed } from "@/lib/useCveFeed";
import { getReportSeverity, getSeverityColor, type ReportSeverity } from "@/lib/report-severity";
import { meta } from "@/lib/meta";
import type { Article } from "@/lib/sample-data";

export const Route = createFileRoute("/cves")({
  head: () => meta("CVE's", "Unique CVEs aggregated from D.A.V.E. vulnerability feeds."),
  component: CvesPage,
});

const CVE_PATTERN = /\bCVE-\d{4}-\d{4,}\b/i;
const sel = "h-10 rounded-md border bg-background px-3 text-sm";
function cveFor(article: Article) {
  return article.external_id?.match(CVE_PATTERN)?.[0]?.toUpperCase()
    ?? article.title.match(CVE_PATTERN)?.[0]?.toUpperCase()
    ?? article.summary.match(CVE_PATTERN)?.[0]?.toUpperCase()
    ?? article.original_url.match(CVE_PATTERN)?.[0]?.toUpperCase()
    ?? null;
}
function scoreFor(article: Article): number | null {
  if (typeof article.cvssBaseScore === "number") return article.cvssBaseScore;
  const text = `${article.title} ${article.summary}`;
  const changed = [...text.matchAll(/\bCVSS(?:\s+score)?\s+(?:has\s+)?changed\s+from\s+(10(?:\.0)?|[0-9](?:\.\d+)?)\s+to\s+(10(?:\.0)?|[0-9](?:\.\d+)?)/gi)];
  if (changed.length) return Number(changed[changed.length - 1][2]);
  const match = text.match(/\b(?:CVSS(?:\s*v?[234](?:\.\d)?)?(?:\s+score)?\s*[:=]?\s*)(10(?:\.0)?|[0-9](?:\.\d+)?)/i);
  return match ? Number(match[1]) : null;
}
function severityFor(score: number | null, reports: Article[]): ReportSeverity {
  if (score !== null) {
    if (score >= 9) return "critical";
    if (score >= 7) return "high";
    if (score >= 4) return "medium";
    if (score > 0) return "low";
    return "default";
  }
  const rank = getReportSeverity(reports.map((r) => `${r.title} ${r.summary}`).join(" "));
  return rank;
}
function productFor(reports: Article[]): string {
  const text = reports.map((r) => `${r.title}. ${r.summary}`).join(" ");
  // Prefer product-specific phrases in both titles and full descriptions, not only headline text.
  const patterns = [
    /\b(?:affects?|impact(?:s|ed)?|vulnerability\s+in|flaw\s+in|issue\s+in|bug\s+in|in)\s+((?:[A-Z0-9][\w.+#-]*)(?:\s+[A-Z0-9][\w.+#-]*){0,4})(?=\s+(?:before|after|prior|version|versions|through|allowing|that|which|when|where|because|to\s+execute|to\s+cause|could|can|may|does|is|are|contains|fails)\b|[.,;:]|$)/g,
    /\b(?:product|software|application|platform|library|package|plugin|component|device)\s+(?:named\s+)?([A-Z0-9][\w.+#-]*(?:\s+[A-Z0-9][\w.+#-]*){0,3})/g,
    /\b([A-Z][A-Za-z0-9.+#-]*(?:\s+[A-Z][A-Za-z0-9.+#-]*){0,3})\s+(?:versions?\s+[\d*.[\]x-]+|before\s+[\d.]+)/g,
  ];
  const ignored = /^(the|this|that|these|those|remote|local|multiple|various|certain|unknown|unauthenticated|authenticated|arbitrary|improper|insufficient|incorrect|untrusted|affected|vulnerable|attacker|user|system|server|client)$/i;
  for (const pattern of patterns) {
    const matches = [...text.matchAll(pattern)];
    for (const match of matches) {
      const value = match[1]?.trim().replace(/\s+/g, " ");
      if (value && value.length > 2 && !ignored.test(value) && !/^the\s/i.test(value)) return value.slice(0, 90);
    }
  }
  return "—";
}
function CvesPage() {
  const { articles, sources, loading, error } = useCveFeed();
  const [query, setQuery] = useState("");
  const [kevOnly, setKevOnly] = useState(false);
  const [scoreFilter, setScoreFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const cves = useMemo(() => {
    const byCve = new Map<string, Article[]>();
    for (const article of articles) {
      const cve = cveFor(article);
      if (cve) byCve.set(cve, [...(byCve.get(cve) ?? []), article]);
    }
    return [...byCve.entries()].map(([cve, reports]) => {
      const firstReported = [...reports].sort((a, b) => a.published_at.localeCompare(b.published_at))[0];
      const scores = reports.map(scoreFor).filter((value): value is number => value !== null && Number.isFinite(value));
      const score = scores.length ? Math.max(...scores) : null;
      const bySource = new Map<string, Article[]>();
      reports.forEach((report) => bySource.set(report.source_id, [...(bySource.get(report.source_id) ?? []), report]));
      return { cve, reports, date: firstReported?.published_at ?? "", score, bySource, product: productFor(reports), severity: severityFor(score, reports) };
    }).sort((a, b) => {
      const byDate = b.date.localeCompare(a.date);
      if (byDate) return byDate;
      const aParts = a.cve.match(/CVE-(\d{4})-(\d+)/i);
      const bParts = b.cve.match(/CVE-(\d{4})-(\d+)/i);
      const byYear = Number(bParts?.[1] ?? 0) - Number(aParts?.[1] ?? 0);
      return byYear || Number(bParts?.[2] ?? 0) - Number(aParts?.[2] ?? 0);
    });
  }, [articles]);
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const newCount = cves.filter((item) => Date.parse(item.date) >= thirtyDaysAgo).length;
  const kevIds = new Set(articles.filter((article) => article.source_id === "cisa-kev").map(cveFor).filter((id): id is string => Boolean(id)));
  const filtered = cves.filter((item) => {
    if (kevOnly && !kevIds.has(item.cve)) return false;
    if (!item.cve.toLowerCase().includes(query.trim().toLowerCase()) && !item.product.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (scoreFilter === "critical" && !(item.score !== null && item.score >= 9)) return false;
    if (scoreFilter === "high" && !(item.score !== null && item.score >= 7 && item.score < 9)) return false;
    if (scoreFilter === "medium" && !(item.score !== null && item.score >= 4 && item.score < 7)) return false;
    if (scoreFilter === "low" && !(item.score !== null && item.score > 0 && item.score < 4)) return false;
    if (scoreFilter === "none" && !(item.score === 0)) return false;
    if (scoreFilter === "unknown" && item.score !== null) return false;
    return true;
  });
  const paged = pageSize === "all" ? filtered : filtered.slice((page - 1) * pageSize, page * pageSize);
  const clearFilters = () => { setQuery(""); setKevOnly(false); setScoreFilter("all"); setPage(1); };
  const hasFilters = Boolean(query || kevOnly || scoreFilter !== "all");
  return <div className="space-y-5">
    <PageHeader title="CVE's" description="A consolidated view of unique CVE identifiers found across your enabled vulnerability feeds." />
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-3xl font-semibold">{cves.length}</div><div className="mt-1 text-sm text-muted-foreground">CVE's in the catalog</div></div>
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-3xl font-semibold">{newCount}</div><div className="mt-1 text-sm text-muted-foreground">Added in last 30 days</div></div>
      <div className="rounded-lg border bg-card p-4"><div className="font-mono text-3xl font-semibold">{kevIds.size}</div><div className="mt-1 text-sm text-muted-foreground">In the KEV Catalog</div></div>
    </div>
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search CVE number or product…" className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-10 items-center gap-2 rounded-md border bg-background px-3 text-sm"><input type="checkbox" checked={kevOnly} onChange={(event) => { setKevOnly(event.target.checked); setPage(1); }} /> KEV Catalog only</label>
        <select aria-label="Filter by CVSS score" className={sel} value={scoreFilter} onChange={(event) => { setScoreFilter(event.target.value); setPage(1); }}>
          <option value="all">All scores</option><option value="critical">Critical (9.0–10.0)</option><option value="high">High (7.0–8.9)</option><option value="medium">Medium (4.0–6.9)</option><option value="low">Low (0.1–3.9)</option><option value="none">None (0.0)</option><option value="unknown">No score available</option>
        </select>
        {hasFilters && <button type="button" onClick={clearFilters} className="h-10 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground">Clear filters</button>}
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="p-3">CVE</th><th className="p-3">Product affected</th><th className="p-3">Date reported</th><th className="p-3">Score</th><th className="p-3">Reports by feed</th></tr></thead>
        <tbody className="divide-y">
          {paged.map((item) => <Fragment key={item.cve}>
            <tr className="border-l-4" style={{ borderLeftColor: getSeverityColor(item.severity) }}>
              <td className="whitespace-nowrap p-3 font-mono font-medium">{item.cve}{kevIds.has(item.cve) && <span className="ml-2 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">KEV</span>}</td>
              <td className="min-w-44 p-3">{item.product}</td>
              <td className="whitespace-nowrap p-3 text-muted-foreground">{item.date ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.date)) : "—"}</td>
              <td className="whitespace-nowrap p-3 font-mono">{item.score === null ? "—" : item.score.toFixed(1)}{item.score !== null && <span className="ml-1 text-xs text-muted-foreground">{item.severity === "default" ? "None" : item.severity[0].toUpperCase() + item.severity.slice(1)}</span>}</td>
              <td className="p-3"><button type="button" onClick={() => setExpanded(expanded === item.cve ? null : item.cve)} className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">{expanded === item.cve ? <ChevronDown className="size-3.5"/> : <ChevronRight className="size-3.5"/>}{item.reports.length}</button></td>
            </tr>
            {expanded === item.cve && <tr><td colSpan={5} className="bg-muted/20 p-3"><div className="space-y-2">{item.reports.map((report) => <div key={report.id} className="flex flex-col gap-1 rounded-md border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="text-xs text-muted-foreground">{sources.find((source) => source.id === report.source_id)?.name ?? report.source_id} · {new Date(report.published_at).toLocaleString()}</div><div className="text-sm font-medium">{report.title}</div><p className="line-clamp-2 text-xs text-muted-foreground">{report.summary}</p></div><a href={report.original_url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-primary hover:underline">Open report <ExternalLink className="size-3"/></a></div>)}</div></td></tr>}
          </Fragment>)}
          {!filtered.length && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{loading ? "Loading CVE feeds…" : "No CVE identifiers match the selected filters."}</td></tr>}
        </tbody>
      </table></div>
      <div className="px-3"><PaginationControls total={filtered.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize}/></div>
    </div>
    <p className="text-xs text-muted-foreground">Showing {paged.length} of {filtered.length} matching CVEs ({cves.length} total). Report counts include individual reports, including multiple reports from the same feed. Product names are inferred from report text when identifiable and may be unavailable for some CVEs.</p>
  </div>;
}
