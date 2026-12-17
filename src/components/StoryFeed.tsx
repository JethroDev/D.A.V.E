import { useMemo, useState } from "react";
import { Search, X, RefreshCw, AlertCircle } from "lucide-react";
import type { StoryGroup } from "@/lib/sample-data";
import { useSaved } from "@/lib/saved";
import { useCveFeed } from "@/lib/useCveFeed";
import { StoryCard } from "./StoryCard";
import { REPORT_TAGS, useReportTags } from "@/lib/report-tags";
import { PaginationControls, type PageSize } from "@/components/PaginationControls";

const DATES = { all: Infinity, "24h": 24, "48h": 48, "7d": 168 } as const;
const sel = "h-9 rounded-md border bg-card px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function StoryFeed({ initialSource = "", onlySaved = false, truncateSummaries = false }: { initialTopic?: string; initialSource?: string; onlySaved?: boolean; truncateSummaries?: boolean }) {
  const saved = useSaved();
  const reportTags = useReportTags();
  const feed = useCveFeed();
  const sortedSources = useMemo(() => [...feed.sources].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true })), [feed.sources]);
  const [q, setQ] = useState("");
    const [source, setSource] = useState(initialSource);
  const [date, setDate] = useState<keyof typeof DATES>("all");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return feed.storyGroups
      .filter((g: StoryGroup) => {
        if (onlySaved && !saved.includes(g.id)) return false;
        if (tag === "untagged" && reportTags[g.id]) return false;
        if (tag && tag !== "untagged" && reportTags[g.id] !== tag) return false;
        const arts = g.article_ids.map((id) => feed.articles.find((a) => a.id === id)).filter(Boolean);
        if (source && !arts.some((x) => x?.source_id === source)) return false;
        if ((Date.now() - new Date(arts[0]?.published_at ?? 0).getTime()) / 3600000 > DATES[date]) return false;
        if (term && ![g.headline, g.summary, ...arts.flatMap((x) => x ? [x.title, x.summary, x.original_url, feed.sources.find((s) => s.id === x.source_id)?.name ?? ""] : [])].some((t) => t.toLowerCase().includes(term))) return false;
        return true;
      })
      .sort((x, y) => {
        const xt = feed.articles.find((a) => a.id === x.article_ids[0])?.published_at ?? "";
        const yt = feed.articles.find((a) => a.id === y.article_ids[0])?.published_at ?? "";
        return yt.localeCompare(xt);
      });
  }, [feed.articles, feed.storyGroups, feed.sources, q, source, date, saved, onlySaved, tag, reportTags]);

  const active = q || source || date !== "all" || tag !== "";
  const pagedList = pageSize === "all" ? list : list.slice((page - 1) * pageSize, page * pageSize);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search all stories and sources…" className={`${sel} w-full pl-8`} />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <select aria-label="Date" className={sel} value={date} onChange={(e) => { setDate(e.target.value as keyof typeof DATES); setPage(1); }}>
            <option value="all">Any time</option><option value="24h">Last 24h</option><option value="48h">Last 48h</option><option value="7d">Last 7 days</option>
          </select>
          <select aria-label="Source" className={sel} value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}>
            <option value="">All sources</option>{sortedSources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select aria-label="Report tag filter" className={sel} value={tag} onChange={(e) => { setTag(e.target.value); setPage(1); }}><option value="">All tags</option><option value="untagged">Untagged</option>{REPORT_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{feed.loading ? "Loading CVE feed…" : `${list.length} ${list.length === 1 ? "story" : "stories"} from ${feed.sources.length} feeds`}</span>
        <button onClick={feed.refresh} disabled={feed.loading} className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-muted disabled:opacity-50"><RefreshCw className={`size-3 ${feed.loading ? "animate-spin" : ""}`} /> Refresh</button>
        {active && <button onClick={() => { setQ(""); setSource(""); setDate("all"); setTag(""); setPage(1); }} className="inline-flex items-center gap-1 hover:text-foreground"><X className="size-3" /> Clear filters</button>}
      </div>
      {feed.error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"><AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" /><div><strong>Could not fully load the feed.</strong><p className="mt-1 text-muted-foreground">{feed.error} Check your internet connection and the local Vite proxy.</p></div></div>}
      {feed.refreshedAt && <p className="text-xs text-muted-foreground">Last fetched {new Date(feed.refreshedAt).toLocaleString()}</p>}
      <div className="space-y-3">
        {pagedList.map((g) => <StoryCard key={g.id} story={g} articlesData={feed.articles} sourcesData={feed.sources} truncateSummary={truncateSummaries} />)}
        {!feed.loading && list.length === 0 && !feed.error && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{onlySaved ? "No saved stories yet. Use Save on any story card." : "No advisories match these filters."}</p>}
      </div>
      <PaginationControls total={list.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
