// SAMPLE DATA ONLY. Shapes mirror db/schema.sql so real imports can replace this later.
export type SourceType = "rss" | "x" | "reddit" | "api" | "website";
export type DataOrigin = "sample" | "imported";

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  homepage_url: string;
  feed_url: string | null;
  is_active: boolean;
  origin: DataOrigin;
  refresh_interval?: "15m" | "30m" | "60m" | "2h" | "4h" | "manual";
}

export interface Article {
  id: string;
  source_id: string;
  external_id: string | null;
  original_url: string;
  normalized_url: string;
  title: string;
  summary: string;
  published_at: string;
  collected_at: string;
  origin: DataOrigin;
  cvssBaseScore?: number;
  cvssVersion?: string;
  severity?: "critical" | "high" | "medium" | "low" | "none";
}

export type StoryStatus = "developing" | "ongoing" | "settled";

export interface StoryGroup {
  id: string;
  headline: string;
  summary: string;
  topics: string[];
  status: StoryStatus;
  origin: DataOrigin;
  article_ids: string[]; // story_group_articles join
}

// Fixed reference time so sample timestamps stay stable.
export const SAMPLE_NOW = new Date("2026-10-23T08:00:00Z").getTime();
const h = (hours: number) => new Date(SAMPLE_NOW - hours * 3600_000).toISOString();

export const TOPICS = [
  "Energy",
  "AI & Computing",
  "Climate",
  "Markets",
  "Health",
  "Policy",
  "Space",
  "Cybersecurity",
] as const;

export const sources: Source[] = [
  { id: "s1", name: "Northwind Wire", type: "rss", homepage_url: "https://example.com/northwind", feed_url: "https://example.com/northwind/rss", is_active: true, origin: "sample" },
  { id: "s2", name: "The Ledger Daily", type: "website", homepage_url: "https://example.com/ledger", feed_url: null, is_active: true, origin: "sample" },
  { id: "s3", name: "@grid_analyst", type: "x", homepage_url: "https://example.com/x/grid_analyst", feed_url: null, is_active: true, origin: "sample" },
  { id: "s4", name: "r/energypolicy", type: "reddit", homepage_url: "https://example.com/r/energypolicy", feed_url: null, is_active: true, origin: "sample" },
  { id: "s5", name: "OpenData Newsfeed API", type: "api", homepage_url: "https://example.com/opendata", feed_url: "https://example.com/opendata/v1", is_active: true, origin: "sample" },
  { id: "s6", name: "Harbor Science Review", type: "rss", homepage_url: "https://example.com/harbor", feed_url: "https://example.com/harbor/feed", is_active: true, origin: "sample" },
  { id: "s7", name: "Meridian Health Post", type: "website", homepage_url: "https://example.com/meridian", feed_url: null, is_active: false, origin: "sample" },
  { id: "s8", name: "r/netsec", type: "reddit", homepage_url: "https://example.com/r/netsec", feed_url: null, is_active: true, origin: "sample" },
];

const a = (id: string, source_id: string, slug: string, title: string, summary: string, hoursAgo: number, external_id: string | null = null): Article => {
  const src = sources.find((s) => s.id === source_id)!;
  const url = `${src.homepage_url}/${slug}`;
  return { id, source_id, external_id, original_url: url + "?utm_source=sample", normalized_url: url.replace(/^https?:\/\//, ""), title, summary, published_at: h(hoursAgo), collected_at: h(hoursAgo - 0.3), origin: "sample" };
};

export const articles: Article[] = [
  a("a1", "s1", "eu-grid-storage-deal", "EU ministers agree grid-scale storage funding framework", "A €14bn framework targets battery and pumped-hydro capacity by 2030.", 2),
  a("a2", "s2", "storage-framework-analysis", "What the EU storage deal means for utilities", "Analysts expect tender rounds to open in early 2027.", 3.5),
  a("a3", "s3", "status/1849", "Thread: the storage numbers behind the EU deal", "Breakdown of capacity targets by member state.", 4, "1849000000000000001"),
  a("a4", "s4", "comments/xk21", "Discussion: Is €14bn enough for EU storage?", "Community debate on scale versus need.", 5, "t3_xk21"),
  a("a5", "s5", "chip-export-rules", "New chip export rules published for advanced accelerators", "Licensing thresholds revised for high-performance compute.", 6, "odn-55821"),
  a("a6", "s1", "chip-rules-reaction", "Chipmakers respond to revised export thresholds", "Industry groups request a longer compliance window.", 8),
  a("a7", "s2", "chip-supply-chain", "Supply-chain impacts of accelerator export limits", "Cloud providers review regional capacity plans.", 11),
  a("a8", "s6", "arctic-ice-minimum", "Arctic sea ice reaches fourth-lowest recorded minimum", "Satellite data confirms seasonal minimum for 2026.", 14),
  a("a9", "s5", "arctic-dataset", "Updated polar ice dataset released", "Daily extent data now available for 1979–2026.", 15, "odn-55790"),
  a("a10", "s2", "rate-decision", "Central bank holds rates, signals cut in December", "Statement cites cooling core inflation.", 20),
  a("a11", "s1", "rate-hold-markets", "Bond yields slip after rate hold", "Ten-year yields fall 9 basis points.", 21),
  a("a12", "s3", "status/1851", "Rate decision: three takeaways", "Short commentary on forward guidance.", 22, "1851000000000000002"),
  a("a13", "s7", "malaria-vaccine-rollout", "Second-generation malaria vaccine rollout expands to six countries", "Doses scheduled to reach 4m children in 2027.", 30),
  a("a14", "s6", "malaria-trial-data", "Trial data supports wider malaria vaccine use", "Efficacy held at 75% across 18 months.", 33),
  a("a15", "s8", "comments/vpn-flaw", "Critical flaw disclosed in popular enterprise VPN appliance", "Patch available; active exploitation reported.", 40, "t3_vpn9"),
  a("a16", "s1", "vpn-flaw-advisory", "Agencies issue advisory over VPN vulnerability", "Organisations urged to patch within 72 hours.", 42),
  a("a17", "s5", "vpn-cve", "CVE record published for VPN appliance flaw", "Severity score 9.8.", 43, "odn-55701"),
  a("a18", "s6", "lunar-lander-test", "Commercial lunar lander completes engine qualification", "Launch window remains targeted for Q2 2027.", 60),
  a("a19", "s4", "comments/zz09", "Local council approves community solar pilot", "300 households to join shared-ownership scheme.", 75, "t3_zz09"),
  a("a20", "s2", "ai-safety-bill", "Parliament committee advances AI transparency bill", "Model providers would publish incident reports.", 90),
  a("a21", "s1", "ai-bill-amendments", "Amendments to AI bill narrow scope for open models", "Smaller developers exempt from audit duties.", 96),
  a("a22", "s6", "heatwave-review", "Review finds heatwave warnings reached 82% of residents", "Report recommends SMS-based alerts.", 150),
];

export const storyGroups: StoryGroup[] = [
  { id: "g1", headline: "EU agrees €14bn framework for grid-scale energy storage", summary: "Ministers approved funding for battery and pumped-hydro capacity, with tenders expected in 2027. Coverage spans wire reports, analysis, and community discussion.", topics: ["Energy", "Policy"], status: "developing", origin: "sample", article_ids: ["a1", "a2", "a3", "a4"] },
  { id: "g2", headline: "Revised export rules tighten limits on advanced AI chips", summary: "New licensing thresholds for accelerators prompt industry requests for longer compliance windows and cloud capacity reviews.", topics: ["AI & Computing", "Policy", "Markets"], status: "developing", origin: "sample", article_ids: ["a5", "a6", "a7"] },
  { id: "g3", headline: "Arctic sea ice hits fourth-lowest minimum on record", summary: "Satellite observations confirm the 2026 seasonal minimum; an updated public dataset accompanies the finding.", topics: ["Climate"], status: "settled", origin: "sample", article_ids: ["a8", "a9"] },
  { id: "g4", headline: "Central bank holds rates and signals a December cut", summary: "Markets reacted with lower bond yields after guidance pointed to easing as core inflation cools.", topics: ["Markets", "Policy"], status: "ongoing", origin: "sample", article_ids: ["a10", "a11", "a12"] },
  { id: "g5", headline: "Malaria vaccine rollout expands after strong trial data", summary: "Six countries join the programme as 18-month data shows sustained efficacy.", topics: ["Health"], status: "ongoing", origin: "sample", article_ids: ["a13", "a14"] },
  { id: "g6", headline: "Actively exploited flaw in enterprise VPN appliance", summary: "A critical vulnerability (severity 9.8) has a patch available; agencies urge organisations to update within 72 hours.", topics: ["Cybersecurity"], status: "developing", origin: "sample", article_ids: ["a15", "a16", "a17"] },
  { id: "g7", headline: "Commercial lunar lander passes engine qualification", summary: "The milestone keeps a Q2 2027 launch window on track.", topics: ["Space"], status: "settled", origin: "sample", article_ids: ["a18"] },
  { id: "g8", headline: "Community solar pilot approved for 300 households", summary: "A shared-ownership scheme will be trialled by the local council.", topics: ["Energy", "Climate"], status: "settled", origin: "sample", article_ids: ["a19"] },
  { id: "g9", headline: "AI transparency bill advances with narrowed scope", summary: "Committee approval comes with amendments exempting smaller open-model developers from audits.", topics: ["AI & Computing", "Policy"], status: "ongoing", origin: "sample", article_ids: ["a20", "a21"] },
  { id: "g10", headline: "Heatwave warning review recommends SMS alerts", summary: "An official review found warnings reached 82% of residents.", topics: ["Climate", "Health"], status: "settled", origin: "sample", article_ids: ["a22"] },
];

export const sourceById = (id: string) => sources.find((s) => s.id === id)!;
export const articlesFor = (g: StoryGroup) =>
  g.article_ids.map((id) => articles.find((x) => x.id === id)!).sort((x, y) => y.published_at.localeCompare(x.published_at));
export const latestTime = (g: StoryGroup) => articlesFor(g)[0]?.published_at ?? "";

export const SOURCE_TYPE_LABEL: Record<SourceType, string> = { rss: "RSS", x: "X", reddit: "Reddit", api: "API", website: "Website" };

export function formatTime(iso: string) {
  const d = new Date(iso);
  const diffH = (Date.now() - d.getTime()) / 3600_000;
  const rel = diffH < 1 ? "<1h ago" : diffH < 24 ? `${Math.round(diffH)}h ago` : `${Math.round(diffH / 24)}d ago`;
  const abs = d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${abs} UTC · ${rel}`;
}
