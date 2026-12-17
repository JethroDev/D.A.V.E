import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { useCveFeed } from "@/lib/useCveFeed";

export const Route = createFileRoute("/topics/")({ component: Topics });

function Topics() {
  const { storyGroups, articles, loading, error } = useCveFeed();
  const topics = [...new Set(storyGroups.flatMap((g) => g.topics))];
  const max = Math.max(1, ...topics.map((t) => storyGroups.filter((g) => g.topics.includes(t)).length));
  return (
    <>
      <PageHeader title="Topics" description="Topics detected in the live CVE.now feed." />
      {loading && <p className="mb-3 text-sm text-muted-foreground">Loading topics…</p>}
      {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
      {!loading && topics.length === 0 && !error && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No topics yet.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {topics.map((t) => {
          const gs = storyGroups.filter((g) => g.topics.includes(t));
          const reports = gs.reduce((n, g) => n + g.article_ids.length, 0);
          const latest = gs[0] ? articles.find((a) => a.id === gs[0].article_ids[0]) : undefined;
          return (
            <Link key={t} to="/topics/$topic" params={{ topic: t }} className="rounded-lg border bg-card p-4 transition-shadow hover:shadow-md">
              <div className="flex items-baseline justify-between"><h2 className="font-semibold">{t}</h2><span className="font-mono text-xs text-muted-foreground">{reports} reports</span></div>
              <div className="mt-2 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(gs.length / max) * 100}%` }} /></div>
              {latest && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground"><span className="font-mono text-[11px]">{new Date(latest.published_at).toLocaleString()}</span><br />{gs[0].headline}</p>}
            </Link>
          );
        })}
      </div>
    </>
  );
}
