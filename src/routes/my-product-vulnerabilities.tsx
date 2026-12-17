import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, PackageSearch, Search } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { StoryCard } from "@/components/StoryCard";
import { useCveFeed } from "@/lib/useCveFeed";
import type { Article, StoryGroup } from "@/lib/sample-data";
import { meta } from "@/lib/meta";
import { setReportTag, useReportTags } from "@/lib/report-tags";
import { PaginationControls, type PageSize } from "@/components/PaginationControls";

export const Route = createFileRoute("/my-product-vulnerabilities")({
  head: () => meta("My Product Vulnerabilities", "RSS reports mentioning products in your uploaded inventory."),
  component: MyProductVulnerabilities,
});

type ProductVersion = { product: string; version: string };
const PRODUCT_STORAGE_KEY = "signal-desk-product-versions-v1";

function readProducts(): ProductVersion[] {
  try {
    const stored = localStorage.getItem(PRODUCT_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored) as { rows?: ProductVersion[] };
    return Array.isArray(parsed.rows) ? parsed.rows.filter((row) => row && typeof row.product === "string" && row.product.trim()) : [];
  } catch {
    return [];
  }
}

function MyProductVulnerabilities() {
  const feed = useCveFeed();
  const reportTags = useReportTags();
  const [products, setProducts] = useState<ProductVersion[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("all");
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("untagged");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);

  useEffect(() => {
    const load = () => setProducts(readProducts());
    load();
    window.addEventListener("storage", load);
    window.addEventListener("signal-desk-products-changed", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("signal-desk-products-changed", load);
    };
  }, []);

  const uniqueProducts = useMemo(() => [...new Map(products.map((p) => [p.product.trim().toLocaleLowerCase(), p.product.trim()])).values()].sort((a, b) => a.localeCompare(b)), [products]);
  const matches = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const selected = selectedProduct === "all" ? uniqueProducts : [selectedProduct];
    const matchedArticles: Article[] = feed.articles.filter((article) => {
      const searchable = `${article.title} ${article.summary}`.toLocaleLowerCase();
      const productMatch = selected.some((product) => product && searchable.includes(product.toLocaleLowerCase()));
      return productMatch && (!normalizedQuery || searchable.includes(normalizedQuery) || article.original_url.toLocaleLowerCase().includes(normalizedQuery));
    });
    const articleIds = new Set(matchedArticles.map((article) => article.id));
    const matchedGroups: StoryGroup[] = feed.storyGroups.flatMap((group) => {
      const isTagged = Boolean(reportTags[group.id]);
      if (tagFilter === "untagged" && isTagged) return [];
      if (tagFilter === "na" && reportTags[group.id] !== "N/A for my Environment") return [];
      if (tagFilter === "fixed" && reportTags[group.id] !== "Fixed in my Environment") return [];
      const ids = group.article_ids.filter((id) => articleIds.has(id));
      if (!ids.length) return [];
      const articles = matchedArticles.filter((article) => ids.includes(article.id));
      const newest = [...articles].sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
      return [{ ...group, id: group.id, headline: newest?.title ?? group.headline, summary: newest?.summary ?? group.summary, article_ids: ids }];
    }).sort((a, b) => {
      const at = Math.max(...a.article_ids.map((id) => Date.parse(matchedArticles.find((article) => article.id === id)?.published_at ?? "") || 0));
      const bt = Math.max(...b.article_ids.map((id) => Date.parse(matchedArticles.find((article) => article.id === id)?.published_at ?? "") || 0));
      return bt - at;
    });
    return { articles: matchedArticles, groups: matchedGroups };
  }, [feed.articles, feed.storyGroups, query, selectedProduct, uniqueProducts, reportTags, tagFilter]);

  return (
    <>
      <PageHeader title="My Product Vulnerabilities" description="RSS reports that mention products from your uploaded Product and Version inventory." />
      {products.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-8 text-center">
          <PackageSearch className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="font-semibold">No product inventory found</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">Upload an Excel file with Product and Version columns in Settings first. This page will then show RSS items whose title or summary mentions one of your products.</p>
        </div>
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{uniqueProducts.length}</div><div className="text-xs text-muted-foreground">Products in inventory</div></div>
            <div className="rounded-lg border bg-card p-3"><div className="font-mono text-2xl font-semibold">{matches.articles.length}</div><div className="text-xs text-muted-foreground">Matching Reports</div></div>
          </div>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search matching reports…" className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></label>
            <select value={selectedProduct} onChange={(e) => { setSelectedProduct(e.target.value); setPage(1); }} className="h-10 rounded-md border bg-background px-3 text-sm sm:w-64" aria-label="Filter by product"><option value="all">All my products</option>{uniqueProducts.map((product) => <option key={product} value={product}>{product}</option>)}</select>
            <select value={tagFilter} onChange={(e) => { setTagFilter(e.target.value); setPage(1); }} className="h-10 rounded-md border bg-background px-3 text-sm" aria-label="Filter tagged reports"><option value="untagged">Untagged items</option><option value="na">Tagged N/A</option><option value="fixed">Tagged Fixed</option></select>
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">Matching is case-insensitive and checks the RSS item title and summary/content. Versions are kept in your inventory for future version-aware matching; this first version matches by product name.</p><button type="button" disabled={matches.groups.length === 0} onClick={() => matches.groups.forEach((group) => setReportTag(group.id, "N/A for my Environment", group.headline))} className="rounded-md border px-3 py-2 text-xs font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">Tag all matching as N/A for my Environment</button></div>
          {feed.loading && <p className="py-8 text-center text-sm text-muted-foreground">Loading RSS feeds…</p>}
          {feed.error && <p role="alert" className="mb-4 flex items-start gap-2 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{feed.error}</p>}
          {!feed.loading && matches.groups.length === 0 && <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No reports match this view. Try selecting another tag filter or check your product inventory.</div>}
          <div className="space-y-3">{(pageSize === "all" ? matches.groups : matches.groups.slice((page - 1) * pageSize, page * pageSize)).map((group) => <StoryCard key={group.id} story={group} articlesData={matches.articles} sourcesData={feed.sources} truncateSummary />)}</div>
          <PaginationControls total={matches.groups.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </>
      )}
    </>
  );
}
