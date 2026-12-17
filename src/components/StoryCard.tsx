import { useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Layers } from "lucide-react";
import { articles as sampleArticles, sources as sampleSources, formatTime, SOURCE_TYPE_LABEL, type Article, type Source, type StoryGroup } from "@/lib/sample-data";
import { toggleSaved, useSaved } from "@/lib/saved";
import { cn } from "@/lib/utils";
import { getStorySeverity, getSeverityColor } from "@/lib/report-severity";
import { REPORT_TAGS, setReportTag, useReportTags } from "@/lib/report-tags";

const statusStyle = {
  developing: "bg-signal/15 text-signal",
  ongoing: "bg-accent text-accent-foreground",
  settled: "bg-muted text-muted-foreground",
};

export function OriginBadge({ origin }: { origin: "sample" | "imported" }) {
  return origin === "sample" ? (
    <span className="rounded bg-sample px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-sample-foreground">Sample</span>
  ) : null;
}

export function StoryCard({ story, articlesData = sampleArticles, sourcesData = sampleSources, truncateSummary = false }: { story: StoryGroup; articlesData?: Article[]; sourcesData?: Source[]; truncateSummary?: boolean }) {
  const [open, setOpen] = useState(false);
  const saved = useSaved().includes(story.id);
  const reportTags = useReportTags();
  const reportTag = reportTags[story.id] ?? "";
  // Resolve this group's articles from the data supplied by the active feed,
  // rather than always reading the original demo dataset.
  const arts = story.article_ids
    .map((id) => articlesData.find((article) => article.id === id))
    .filter((article): article is Article => Boolean(article))
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
  const latest = arts[0]?.published_at ?? new Date().toISOString();
  const sourceFor = (sourceId: string) =>
    sourcesData.find((source) => source.id === sourceId) ?? {
      id: sourceId, name: sourceId, type: "rss" as const,
      homepage_url: "https://cve.now/", feed_url: null,
      is_active: true, origin: "imported" as const,
    };
  const srcNames = [...new Set(arts.map((article) => sourceFor(article.source_id).name))];
  const cveIds = [...new Set(arts.map((article) => {
    const candidate = article.external_id?.match(/CVE-\d{4}-\d+/i)?.[0] ?? article.title.match(/CVE-\d{4}-\d+/i)?.[0];
    return candidate?.toUpperCase();
  }).filter((id): id is string => Boolean(id)))];
  const severityColor = getSeverityColor(getStorySeverity(story, articlesData));

  return (
    <article className="rounded-lg border border-l-4 bg-card p-4 shadow-sm transition-shadow hover:shadow-md" style={{ borderLeftColor: severityColor }}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <OriginBadge origin={story.origin} />
        {cveIds.map((id) => <span key={id} className="rounded border border-primary/30 bg-primary/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">{id}</span>)}
        {story.origin === "sample" && <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium capitalize", statusStyle[story.status])}>{story.status}</span>}
        <time className="font-mono">{formatTime(latest)}</time>
      </div>
      <h3 className="mt-2 text-base font-semibold leading-snug">{story.headline}</h3>
      <p
        className="mt-1 text-sm text-muted-foreground"
        style={truncateSummary ? {
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: 5,
          overflow: "hidden",
          overflowWrap: "break-word",
        } : undefined}
        title={truncateSummary ? story.summary : undefined}
      >{story.summary}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Sources:</span> {srcNames.join(" · ")}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {reportTag && <span className="rounded bg-muted px-2 py-1 text-xs font-medium">{reportTag}</span>}
        <div className="ml-auto flex items-center gap-1.5">
          <select aria-label="Report tag" title="Tag this report" value={reportTag} onChange={(e) => setReportTag(story.id, e.target.value as typeof reportTag, story.headline)} className="h-8 max-w-44 rounded-md border bg-background px-2 text-xs">
            <option value="">No tag</option>{REPORT_TAGS.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </select>
          <button onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-muted" aria-expanded={open}>
            <Layers className="size-3.5" /> {arts.length} {arts.length === 1 ? "report" : "reports"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
          <button onClick={() => toggleSaved(story.id)} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-muted", saved && "text-primary")} aria-pressed={saved}>
            {saved ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />} {saved ? "Saved" : "Save"}
          </button>
          <a href={arts[0]?.original_url} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-xs font-medium hover:bg-muted">
            Open source <ExternalLink className="size-3" />
          </a>
        </div>
      </div>
      {open && (
        <ul className="mt-3 divide-y rounded-md border bg-background">
          {arts.map((x) => {
            const s = sourceFor(x.source_id);
            return (
              <li key={x.id} className="flex items-start gap-3 p-2.5 text-sm">
                <span className="mt-0.5 w-16 shrink-0 font-mono text-[10px] uppercase text-muted-foreground">{SOURCE_TYPE_LABEL[s.type]}</span>
                <div className="min-w-0 flex-1">
                  <a href={x.original_url} target="_blank" rel="noreferrer" className="font-medium hover:text-primary hover:underline">{x.title}</a>
                  <p className="text-xs text-muted-foreground">{s.name} · {formatTime(x.published_at)}</p>
                </div>
                <ExternalLink className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
