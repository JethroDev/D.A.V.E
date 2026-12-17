import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, RefreshCw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/tldr-cves")({
  head: () => meta("TLDR CVE", "CVE vulnerability updates with plain-language guidance."),
  component: TldrCvesPage,
});

type FeedItem = {
  title: string;
  link: string;
  description: string;
  date: string;
  verdict: string;
  scare: string;
  product: string;
  cve: string;
  exploit: string;
  attacks: string;
  kev: string;
};

const verdictClasses: Record<string, string> = {
  "patch now": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  "harden now": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  "patch now if…": "border-yellow-500/40 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  "patch now if...": "border-yellow-500/40 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  "next cycle": "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300",
  watching: "border-border bg-muted text-muted-foreground",
};

const exploitClasses: Record<string, string> = {
  "public exploit code is out": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  "shown working, code not public": "border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  "no public exploit": "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300",
};

const attacksClasses: Record<string, string> = {
  "attacks seen in the wild": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  "no attacks seen yet": "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300",
};

const kevClasses: Record<string, string> = {
  "on cisa's exploited list": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
};

const scareClasses: Record<string, string> = {
  shrug: "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300",
  "keep an eye on it": "border-yellow-500/40 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  "check today": "border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  "drop everything": "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
};

function FeedLabel({ children, className = "" }: { children: string; className?: string }) {
  return <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${className || "border-border bg-muted text-muted-foreground"}`}>{children}</span>;
}
const FEED_URL = "https://tldrcve.com/feed.xml";

function TldrCvesPage() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [timeFilter, setTimeFilter] = useState("all");
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [scareFilter, setScareFilter] = useState("all");
  const [exploitFilter, setExploitFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/rss-proxy?url=${encodeURIComponent(FEED_URL)}`, {
        headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`Feed request failed (HTTP ${response.status}).`);
      const xml = await response.text();
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      if (doc.querySelector("parsererror")) throw new Error("The feed returned invalid XML.");
      const nodes = [...doc.getElementsByTagName("*")].filter((node) =>
        ["item", "entry"].includes(node.localName.toLowerCase()),
      );
      const parsed = nodes.map((node) => {
        const get = (name: string) => {
          const child = [...node.children].find((element) => element.localName.toLowerCase() === name);
          return child?.textContent?.trim() ?? "";
        };
        // TLDR CVE publishes metadata as RSS categories keyed by their `domain`
        // attribute (e.g. <category domain="verdict">Patch now</category>).
        // Read those category values rather than looking for non-existent
        // <verdict>, <scare>, <product>, or <cve> child elements.
        const getCategory = (domain: string) => {
          const category = [...node.children].find((element) =>
            element.localName.toLowerCase() === "category" &&
            element.getAttribute("domain")?.trim().toLowerCase() === domain,
          );
          return category?.textContent?.trim() ?? "";
        };
        const linkNode = [...node.children].find((element) => element.localName.toLowerCase() === "link");
        const rawLink = linkNode?.getAttribute("href") || linkNode?.textContent?.trim() || "";
        const description = get("description") || get("summary") || get("content");
        return {
          title: get("title") || "Untitled CVE update",
          link: rawLink,
          description: description.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(),
          date: get("pubDate") || get("published") || get("updated"),
          verdict: getCategory("verdict"),
          scare: getCategory("scare"),
          product: getCategory("product"),
          cve: getCategory("cve"),
          exploit: getCategory("exploit"),
          attacks: getCategory("attacks"),
          kev: getCategory("kev"),
        };
      }).filter((item) => item.title);
      setItems(parsed);
      if (!parsed.length) setError("The feed loaded, but no entries were found.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the TLDR CVE feed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const products = [...new Set<string>(items.map((item) => item.product).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b));
  const filteredItems = items.filter((item) => {
    const published = Date.parse(item.date);
    const ageHours = Number.isFinite(published) ? (Date.now() - published) / 3_600_000 : Number.POSITIVE_INFINITY;
    const matchesTime = timeFilter === "all" || (timeFilter === "24h" ? ageHours <= 24 && ageHours >= 0 : timeFilter === "48h" ? ageHours <= 48 && ageHours >= 0 : ageHours <= 168 && ageHours >= 0);
    const matchesSearch = !normalizedSearch || [item.product, item.cve, item.exploit, item.attacks, item.kev]
      .some((value) => value.toLocaleLowerCase().includes(normalizedSearch));
    return matchesTime && matchesSearch &&
      (verdictFilter === "all" || item.verdict === verdictFilter) &&
      (scareFilter === "all" || item.scare === scareFilter) &&
      (exploitFilter === "all" || item.exploit === exploitFilter) &&
      (productFilter === "all" || item.product === productFilter);
  });
  const verdictOptions = [...new Set(items.map((item) => item.verdict).filter((value): value is string => Boolean(value)))].sort();
  const scareOptions = [...new Set(items.map((item) => item.scare).filter((value): value is string => Boolean(value)))].sort();
  const exploitOptions = [...new Set(items.map((item) => item.exploit).filter((value): value is string => Boolean(value)))].sort();

  return <div className="space-y-5">
    <PageHeader title="TLDR CVE" description="A dedicated view of the TLDR CVE feed, kept separate from the main vulnerability aggregation for now." />
    <div className="flex items-center justify-between gap-3">
      <div className="text-sm text-muted-foreground">{loading ? "Loading feed…" : error || `${items.length} feed entr${items.length === 1 ? "y" : "ies"}`}</div>
      <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
    </div>
    {error && !items.length && <div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">{error}</div>}
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <div className="relative sm:col-span-2 lg:col-span-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search Product, CVE, Exploit, Attacks or KEV…"
          aria-label="Search TLDR CVE feed by product, CVE, exploit, attacks or KEV"
          className="w-full rounded-md border bg-background py-2 pl-9 pr-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>}
      </div>
      <select aria-label="Filter by time" value={timeFilter} onChange={(event) => setTimeFilter(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm">
        <option value="all">Time: All time</option><option value="24h">Last 24 hours</option><option value="48h">Last 48 hours</option><option value="7d">Last 7 days</option>
      </select>
      <select aria-label="Filter by verdict" value={verdictFilter} onChange={(event) => setVerdictFilter(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"><option value="all">Verdict: All</option>{verdictOptions.map((value) => <option key={value} value={value}>{value}</option>)}</select>
      <select aria-label="Filter by scare" value={scareFilter} onChange={(event) => setScareFilter(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"><option value="all">Scare: All</option>{scareOptions.map((value) => <option key={value} value={value}>{value}</option>)}</select>
      <select aria-label="Filter by exploit" value={exploitFilter} onChange={(event) => setExploitFilter(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"><option value="all">Exploit: All</option>{exploitOptions.map((value) => <option key={value} value={value}>{value}</option>)}</select>
      <select aria-label="Filter by product" value={productFilter} onChange={(event) => setProductFilter(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"><option value="all">Product: All</option>{products.map((value) => <option key={value} value={value}>{value}</option>)}</select>
    </div>
    <p className="text-xs text-muted-foreground" aria-live="polite">{filteredItems.length} of {items.length} feed entr{items.length === 1 ? "y" : "ies"} shown{normalizedSearch ? ` · search: “${search.trim()}”` : ""}</p>
    <div className="space-y-3">
      {filteredItems.map((item, index) => <article key={`${item.link}-${index}`} className="rounded-lg border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h2 className="font-semibold leading-snug">{item.product ? `${item.product} - ${item.title}` : item.title}</h2>
            <div className="flex flex-wrap gap-1.5">
              {item.verdict && <FeedLabel className={verdictClasses[item.verdict.trim().toLowerCase()] ?? ""}>{item.verdict}</FeedLabel>}
              {item.scare && <FeedLabel className={scareClasses[item.scare.trim().toLowerCase()] ?? ""}>{item.scare}</FeedLabel>}
              {item.exploit && <FeedLabel className={exploitClasses[item.exploit.trim().toLowerCase()] ?? ""}>{item.exploit}</FeedLabel>}
              {item.attacks && <FeedLabel className={attacksClasses[item.attacks.trim().toLowerCase()] ?? ""}>{item.attacks}</FeedLabel>}
              {item.kev && <FeedLabel className={kevClasses[item.kev.trim().toLowerCase()] ?? ""}>{item.kev}</FeedLabel>}
              {item.cve && <FeedLabel className="border-primary/30 bg-primary/5 font-mono text-primary">{item.cve}</FeedLabel>}
            </div>
          </div>
          {item.link && <a href={item.link} target="_blank" rel="noreferrer" aria-label="Open original article" className="shrink-0 text-muted-foreground hover:text-foreground"><ExternalLink className="size-4" /></a>}
        </div>
        {item.date && <p className="mt-1 text-xs text-muted-foreground">{Number.isNaN(Date.parse(item.date)) ? item.date : new Date(item.date).toLocaleString()}</p>}
        {item.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
        {item.link && <a href={item.link} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Read full update <ExternalLink className="ml-1 size-3.5" /></a>}
      </article>)}
      {!loading && !error && !items.length && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">No feed entries are available right now.</p>}
      {!loading && !error && items.length > 0 && filteredItems.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">No entries match the current search and filters. Try changing or clearing a filter.</p>}
    </div>
    <p className="text-xs text-muted-foreground">Feed source: <a className="underline" href={FEED_URL} target="_blank" rel="noreferrer">tldrcve.com/feed.xml</a></p>
  </div>;
}
