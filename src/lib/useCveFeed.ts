import { recordAudit } from "@/lib/audit-log";
import { useCallback, useEffect, useState } from "react";
import type { Article, Source, StoryGroup } from "@/lib/sample-data";

const STORAGE_KEY = "signal-desk-rss-sources-v1";
const NVD_SOURCE: Source = {
  id: "nvd-cve-api", name: "NVD CVE API 2.0", type: "api",
  homepage_url: "https://nvd.nist.gov/", feed_url: "https://services.nvd.nist.gov/rest/json/cves/2.0/",
  is_active: false, origin: "imported", refresh_interval: "4h",
};
const DEFAULT_SOURCES: Source[] = [
  { id: "cve-now", name: "CVE.now", type: "rss", homepage_url: "https://cve.now/", feed_url: "https://cve.now/feed", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "cvefeed-io", name: "CVEFeed.io", type: "rss", homepage_url: "https://cvefeed.io/", feed_url: "https://cvefeed.io/rssfeed/latest.xml", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "pwn-watch", name: "pwn.watch", type: "rss", homepage_url: "https://pwn.watch/", feed_url: "https://pwn.watch/all/feed.xml", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "ncsc-nl", name: "NCSC-NL", type: "rss", homepage_url: "https://advisories.ncsc.nl/", feed_url: "https://advisories.ncsc.nl/rss/advisories", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "subzer0", name: "SubZer0", type: "rss", homepage_url: "https://iliya-bashrc.github.io/SubZer0/", feed_url: "https://iliya-bashrc.github.io/SubZer0/feed.xml", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "cisa-ics", name: "CISA.gov ICS Advisories", type: "rss", homepage_url: "https://www.cisa.gov/", feed_url: "https://www.cisa.gov/cybersecurity-advisories/ics-advisories.xml", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "cisa-kev", name: "CISA.gov KEV", type: "api", homepage_url: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog", feed_url: "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "the-hacker-news", name: "The Hacker News", type: "rss", homepage_url: "https://thehackernews.com/", feed_url: "https://feeds.feedburner.com/TheHackersNews", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "security-nl", name: "Security.nl", type: "rss", homepage_url: "https://www.security.nl/", feed_url: "https://www.security.nl/rss/headlines.xml", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "tenable-cve-newest", name: "Tenable CVE - Newest", type: "website", homepage_url: "https://www.tenable.com/cve/feeds", feed_url: "https://www.tenable.com/cve/feeds?sort=newest", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "tenable-cve-updated", name: "Tenable CVE - Updated", type: "website", homepage_url: "https://www.tenable.com/cve/feeds", feed_url: "https://www.tenable.com/cve/feeds?sort=updated", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "cloudflare-zero-wire", name: "Cloudflare Zero-Wire", type: "rss", homepage_url: "https://radar.cloudflare.com/zero-wire", feed_url: "https://radar.cloudflare.com/zero-wire/feed", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "cloudflare-cves", name: "Cloudflare CVE's", type: "rss", homepage_url: "https://radar.cloudflare.com/zero-wire/cves", feed_url: "https://radar.cloudflare.com/zero-wire/cves/feed", is_active: false, origin: "imported", refresh_interval: "4h" },
  { id: "darkweb-informer", name: "Darkweb Informer", type: "rss", homepage_url: "https://darkwebinformer.com/", feed_url: "https://darkwebinformer.com/rss/", is_active: false, origin: "imported", refresh_interval: "4h" },
  NVD_SOURCE,
];
const NVD_ARTICLES_KEY = "signal-desk-nvd-articles-v1";
const SOURCES_MIGRATED_KEY = "signal-desk-nvd-source-migrated-v1";
const V32_SOURCES_MIGRATED_KEY = "signal-desk-v32-sources-migrated-v1";
const V39_DEFAULTS_MIGRATED_KEY = "signal-desk-v39-defaults-migrated-v1";
const SOURCE_EVENT = "signal-desk-sources-changed";
const REMOVED_SOURCE_IDS_KEY = "signal-desk-removed-rss-source-ids-v1";
const REFRESH_EVENT = "signal-desk-feed-refreshed";
const REFRESHED_AT_KEY = "signal-desk-feed-refreshed-at-v1";

function readRemovedSourceIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REMOVED_SOURCE_IDS_KEY) || "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
  } catch { return new Set(); }
}

function readSources(): Source[] {
  if (typeof window === "undefined") return DEFAULT_SOURCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = DEFAULT_SOURCES.map((source) => ({ ...source, is_active: false, refresh_interval: "4h" as const }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      window.localStorage.setItem(V39_DEFAULTS_MIGRATED_KEY, "1");
      return initial;
    }
    const parsed = JSON.parse(raw) as Source[];
    if (!Array.isArray(parsed)) return DEFAULT_SOURCES;
    const removedSourceIds = readRemovedSourceIds();
    let valid = parsed.filter((s) => s && s.id && s.feed_url && !removedSourceIds.has(s.id));
    // Canonicalize older user-added copies of pwn.watch so reports use the source name, not an rss-* ID.
    const pwnUrl = "https://pwn.watch/all/feed.xml";
    const pwnCopies = valid.filter((s) => s.feed_url?.replace(/\/$/, "") === pwnUrl);
    if (pwnCopies.length) {
      const preferred = pwnCopies.find((s) => s.id === "pwn-watch") ?? pwnCopies[0];
      preferred.id = "pwn-watch"; preferred.name = "pwn.watch"; preferred.homepage_url = "https://pwn.watch/"; preferred.feed_url = pwnUrl;
      valid = valid.filter((s) => !pwnCopies.includes(s) || s === preferred);
    }
    // Add built-in sources to existing browser installs without duplicating feeds by ID or URL.
    const migratedIds = new Set(valid.map((s) => s.id));
    const migratedUrls = new Set(valid.map((s) => s.feed_url?.replace(/\/$/, "")));
    valid = [...valid, ...DEFAULT_SOURCES.filter((source) => !removedSourceIds.has(source.id) && !migratedIds.has(source.id) && !migratedUrls.has(source.feed_url?.replace(/\/$/, "")))];
    // Keep built-in feeds in the requested order and place user-added feeds after them.
    const defaultOrder = new Map(DEFAULT_SOURCES.map((source, index) => [source.id, index]));
    valid.sort((a, b) => {
      const ai = defaultOrder.get(a.id), bi = defaultOrder.get(b.id);
      if (ai !== undefined && bi !== undefined) return ai - bi;
      if (ai !== undefined) return -1;
      if (bi !== undefined) return 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
    if (window.localStorage.getItem(V32_SOURCES_MIGRATED_KEY) !== "1") {
      // NVD is opt-in by default so it does not make API requests until enabled by the user.
      valid = valid.map((source) => source.id === NVD_SOURCE.id ? { ...source, is_active: false } : source);
      window.localStorage.setItem(V32_SOURCES_MIGRATED_KEY, "1");
    }
    if (window.localStorage.getItem(V39_DEFAULTS_MIGRATED_KEY) !== "1") {
      // V39 requires explicit opt-in for every configured feed and uses a four-hour default cadence.
      valid = valid.map((source) => ({ ...source, is_active: false, refresh_interval: "4h" as const }));
      window.localStorage.setItem(V39_DEFAULTS_MIGRATED_KEY, "1");
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(valid));
    window.localStorage.setItem(SOURCES_MIGRATED_KEY, "1");
    return valid;
  } catch { return DEFAULT_SOURCES; }
}

export function saveRssSources(sources: Source[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sources));
  window.localStorage.setItem(SOURCES_MIGRATED_KEY, "1");
  window.dispatchEvent(new Event(SOURCE_EVENT));
}

export function removeRssSource(sourceId: string) {
  const currentSources = readSources();
  const source = currentSources.find((item) => item.id === sourceId);
  if (!source) return null;

  // Built-in feeds are normally restored during migration. Keep a tombstone so
  // an intentionally deleted built-in feed is not silently added again.
  if (DEFAULT_SOURCES.some((item) => item.id === sourceId)) {
    const removedIds = readRemovedSourceIds();
    removedIds.add(sourceId);
    window.localStorage.setItem(REMOVED_SOURCE_IDS_KEY, JSON.stringify([...removedIds]));
  }

  saveRssSources(currentSources.filter((item) => item.id !== sourceId));
  return source;
}

function cleanText(value: string | null | undefined) {
  if (!value) return "";
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}
function firstText(parent: Element, selectors: string[]) {
  for (const selector of selectors) {
    const node = parent.querySelector(selector);
    if (node?.textContent?.trim()) return node.textContent.trim();
  }
  return "";
}
function normalizeArticleUrl(raw: string) {
  try {
    const url = new URL(raw);
    url.hash = "";
    // Preserve meaningful query parameters (notably NCSC advisory IDs), while
    // dropping common analytics parameters so duplicate tracking URLs collapse.
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    return raw.split("#")[0].replace(/\/$/, "");
  }
}
function topicFor(title: string, summary: string): string[] {
  const text = `${title} ${summary}`.toLowerCase();
  const topics: string[] = [];
  const rules: [string, RegExp][] = [
    ["Vulnerabilities", /\bcve-\d{4}-\d+\b|vulnerabilit|security flaw|exploit|patch|zero.day/],
    ["Malware", /malware|ransomware|trojan|botnet|rootkit/],
    ["Threat Intelligence", /threat actor|campaign|phishing|attack|incident|breach/],
    ["Software Updates", /release|update|version|advisory|upgrade/],
  ];
  for (const [label, regex] of rules) if (regex.test(text)) topics.push(label);
  return topics.length ? topics : ["Other security news"];
}
function parseFeed(xml: string, source: Source): { articles: Article[]; groups: StoryGroup[] } {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Feed returned invalid XML.");
  // Some RSS feeds use RDF/namespaced XML. Match by localName so every item
  // is discovered even when the feed uses namespace prefixes or alternate roots.
  const items = [...doc.getElementsByTagName("*")].filter((node) => ["item", "entry"].includes(node.localName.toLowerCase()));
  const articles: Article[] = [];
  const groups: StoryGroup[] = [];
  for (const [index, item] of items.entries()) {
    const title = cleanText(firstText(item, ["title"]));
    const linkNode = item.querySelector("link[ href ], link[href]") ?? item.querySelector("link");
    const guid = firstText(item, ["guid", "id"]) || `${title}-${index}`;
    const rawLink = linkNode?.getAttribute("href") || linkNode?.getAttribute("rdf:resource") || linkNode?.textContent?.trim() || "";
    const link = rawLink || (source.id === "ncsc-nl" && /^NCSC-\d{4}-\d+/i.test(guid) ? `https://advisories.ncsc.nl/advisory?id=${encodeURIComponent(guid)}` : guid);
    const description = cleanText(firstText(item, ["description", "summary", "content", "encoded"]));
    const publishedRaw = firstText(item, ["pubDate", "published", "updated", "date"]);
    const published = publishedRaw && !Number.isNaN(Date.parse(publishedRaw)) ? new Date(publishedRaw).toISOString() : new Date().toISOString();
    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    const id = `${source.id}-${guid}`.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 180);
    const normalized = normalizeArticleUrl(link);
    const ncscCodes = source.id === "ncsc-nl" ? [...title.matchAll(/\[([CHML](?:\/[CHML])*)\]/gi)].flatMap((match) => match[1].toUpperCase().split("/")) : [];
    const ncscRank: Record<string, Article["severity"]> = { C: "critical", H: "high", M: "medium", L: "low" };
    const ncscSeverity = ([...ncscCodes].sort((a, b) => ["C", "H", "M", "L"].indexOf(a) - ["C", "H", "M", "L"].indexOf(b))[0] ? ncscRank[[...ncscCodes].sort((a, b) => ["C", "H", "M", "L"].indexOf(a) - ["C", "H", "M", "L"].indexOf(b))[0]] : undefined);
    const article: Article = { id, source_id: source.id, external_id: guid, original_url: link, normalized_url: normalized, title, summary: description || "No summary was provided by the feed.", published_at: published, collected_at: new Date().toISOString(), origin: "imported", severity: ncscSeverity };
    articles.push(article);
    groups.push({ id: `group-${id}`, headline: title, summary: article.summary, topics: topicFor(title, article.summary), status: "developing", origin: "imported", article_ids: [id] });
  }
  return { articles, groups };
}

const SOURCE_REFRESH_KEY = "signal-desk-source-refresh-times-v1";
const REFRESH_INTERVAL_MS = 30 * 1000;
export const REFRESH_INTERVAL_OPTIONS = [{ value: "15m", label: "15 minutes", ms: 15 * 60_000 }, { value: "30m", label: "30 minutes", ms: 30 * 60_000 }, { value: "60m", label: "60 minutes", ms: 60 * 60_000 }, { value: "2h", label: "2 hours", ms: 2 * 60 * 60_000 }, { value: "4h", label: "4 hours", ms: 4 * 60 * 60_000 }, { value: "manual", label: "Manual", ms: Infinity }] as const;
function intervalMs(source: Source) { return REFRESH_INTERVAL_OPTIONS.find((option) => option.value === (source.refresh_interval ?? "15m"))?.ms ?? 15 * 60_000; }
type SourceRefreshInfo = { lastAttemptAt?: string; lastSuccessAt?: string; error?: string | null };
let sharedArticles: Article[] = typeof window !== "undefined" ? readNvdArticles() : [];
let sharedGroups: StoryGroup[] = sharedArticles.map((article): StoryGroup => ({ id: `group-${article.id}`, headline: article.title, summary: article.summary, topics: topicFor(article.title, article.summary), status: "developing", origin: "imported", article_ids: [article.id] }));
let sharedSources: Source[] = readSources();
let sharedLoading = false;
let sharedError: string | null = null;
let sharedRefreshedAt: string | null = (() => { try { return window.localStorage.getItem(REFRESHED_AT_KEY); } catch { return null; } })();
let lastRefreshAttempt = 0;
let initialized = false;
let refreshTimer: ReturnType<typeof setInterval> | null = null;
let inFlight: Promise<void> | null = null;
const scheduledRefreshesInFlight = new Set<string>();
const listeners = new Set<() => void>();
const sharedRefreshingSources = new Set<string>();
function notify() { listeners.forEach((listener) => listener()); }
function readRefreshInfo(): Record<string, SourceRefreshInfo> {
  try { return JSON.parse(window.localStorage.getItem(SOURCE_REFRESH_KEY) || "{}"); } catch { return {}; }
}
function writeRefreshInfo(info: Record<string, SourceRefreshInfo>) {
  try { window.localStorage.setItem(SOURCE_REFRESH_KEY, JSON.stringify(info)); } catch { /* Storage unavailable */ }
}
function readNvdArticles(): Article[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NVD_ARTICLES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed as Article[] : [];
  } catch { return []; }
}
function nvdArticle(vulnerability: any): Article | null {
  const cve = vulnerability?.cve;
  const id = typeof cve?.id === "string" ? cve.id : "";
  if (!/^CVE-\d{4}-\d+$/.test(id)) return null;
  const descriptions = Array.isArray(cve.descriptions) ? cve.descriptions : [];
  const summary = descriptions.find((d: any) => d.lang === "en" && d.value)?.value || descriptions[0]?.value || "No description was provided by NVD.";
  const published = typeof cve.published === "string" && !Number.isNaN(Date.parse(cve.published)) ? new Date(cve.published).toISOString() : new Date().toISOString();
  const metricGroups = [cve.metrics?.cvssMetricV31, cve.metrics?.cvssMetricV30, cve.metrics?.cvssMetricV40, cve.metrics?.cvssMetricV2];
  const cvssMetric = metricGroups.flatMap((value: any) => Array.isArray(value) ? value : []).find((metric: any) => typeof metric?.cvssData?.baseScore === "number" && metric?.type === "Primary")
    ?? metricGroups.flatMap((value: any) => Array.isArray(value) ? value : []).find((metric: any) => typeof metric?.cvssData?.baseScore === "number");
  const cvssBaseScore = typeof cvssMetric?.cvssData?.baseScore === "number" ? cvssMetric.cvssData.baseScore : undefined;
  const url = `https://nvd.nist.gov/vuln/detail/${id}`;
  return { id: `nvd-${id}`, source_id: NVD_SOURCE.id, external_id: id, original_url: url, normalized_url: url, title: String(summary), summary, published_at: published, collected_at: new Date().toISOString(), origin: "imported", cvssBaseScore, cvssVersion: cvssMetric?.cvssData?.version ?? (cve.metrics?.cvssMetricV40?.includes?.(cvssMetric) ? "4.0" : undefined) };
}
async function fetchNvdSource(source: Source): Promise<{ articles: Article[]; groups: StoryGroup[] }> {
  const now = new Date();
  const refreshInfo = readRefreshInfo();
  const lastSuccess = refreshInfo[source.id]?.lastSuccessAt;
  const start = lastSuccess && !Number.isNaN(Date.parse(lastSuccess)) ? new Date(lastSuccess) : new Date(now.getTime());
  if (!lastSuccess) start.setDate(start.getDate() - 30);
  const fetched: Article[] = [];
  // NVD restricts publication-date queries to a maximum 120-day range.
  const maxRangeMs = 119 * 24 * 60 * 60 * 1000;
  let rangeStart = new Date(start);
  while (rangeStart < now) {
    const rangeEnd = new Date(Math.min(rangeStart.getTime() + maxRangeMs, now.getTime()));
    const params = new URLSearchParams({
      pubStartDate: rangeStart.toISOString(), pubEndDate: rangeEnd.toISOString(),
      resultsPerPage: "2000", startIndex: "0",
    });
    const apiUrl = `${source.feed_url}?${params.toString()}`;
    try {
      const response = await fetch(`/rss-proxy?url=${encodeURIComponent(apiUrl)}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`NVD API HTTP ${response.status}`);
      const data = await response.json();
      const vulnerabilities = Array.isArray(data.vulnerabilities) ? data.vulnerabilities : [];
      const parsed = vulnerabilities.map(nvdArticle).filter((article: Article | null): article is Article => Boolean(article));
      fetched.push(...parsed);
      recordAudit({ category: "Feed API request", action: "NVD API call succeeded", source: source.name, request: apiUrl, details: `NVD returned ${vulnerabilities.length} result(s); ${parsed.length} valid CVE report(s) parsed.`, status: "Success" });
    } catch (error) {
      recordAudit({ category: "Feed API request", action: "NVD API call failed", source: source.name, request: apiUrl, details: error instanceof Error ? error.message : "Unknown API error", status: "Failed" });
      throw error;
    }
    rangeStart = rangeEnd;
  }
  const combined = new Map(readNvdArticles().map((article) => [article.id, article]));
  fetched.forEach((article) => combined.set(article.id, article));
  const articles = [...combined.values()].sort((a, b) => b.published_at.localeCompare(a.published_at));
  window.localStorage.setItem(NVD_ARTICLES_KEY, JSON.stringify(articles));
  const groups = articles.map((article): StoryGroup => ({ id: `group-${article.id}`, headline: article.title, summary: article.summary, topics: topicFor(article.title, article.summary), status: "developing", origin: "imported", article_ids: [article.id] }));
  return { articles: fetched, groups };
}
function parseCisaKev(payload: any, source: Source): { articles: Article[]; groups: StoryGroup[] } {
  if (!Array.isArray(payload?.vulnerabilities)) throw new Error("CISA KEV JSON did not contain the expected vulnerabilities array.");
  const entries = payload.vulnerabilities;
  const articles: Article[] = entries.flatMap((item: any, index: number) => {
    const cve = String(item?.cveID ?? item?.cveId ?? "").trim();
    const title = String(item?.vulnerabilityName ?? cve ?? "CISA Known Exploited Vulnerability").trim();
    if (!cve && !title) return [];
    const summaryParts = [item?.shortDescription, item?.requiredAction ? `Required action: ${item.requiredAction}` : "", item?.notes ? `Notes: ${item.notes}` : ""].filter((v) => typeof v === "string" && v.trim());
    const url = `https://www.cisa.gov/known-exploited-vulnerabilities-catalog?field_cve=${encodeURIComponent(cve)}`;
    const date = typeof item?.dateAdded === "string" && !Number.isNaN(Date.parse(item.dateAdded)) ? new Date(item.dateAdded).toISOString() : new Date().toISOString();
    const id = `cisa-kev-${cve || index}`;
    const summary = summaryParts.join(" ") || title;
    return [{ id, source_id: source.id, external_id: cve || id, original_url: url, normalized_url: url.split("?")[0] + (cve ? `#${cve}` : ""), title, summary, published_at: date, collected_at: new Date().toISOString(), origin: "imported" as const }];
  });
  const groups = articles.map((article): StoryGroup => ({ id: `group-${article.id}`, headline: article.title, summary: article.summary, topics: topicFor(article.title, article.summary), status: "developing", origin: "imported", article_ids: [article.id] }));
  return { articles, groups };
}

function parseTenableCvePage(html: string, source: Source): { articles: Article[]; groups: StoryGroup[] } {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const seen = new Set<string>();
  const articles: Article[] = [];
  for (const anchor of [...doc.querySelectorAll<HTMLAnchorElement>('a[href*="/cve/CVE-"]')]) {
    const href = anchor.href || new URL(anchor.getAttribute("href") || "", source.feed_url!).toString();
    const match = href.match(/\/(CVE-\d{4}-\d+)\b/i);
    if (!match) continue;
    const cve = match[1].toUpperCase();
    if (seen.has(cve)) continue;
    seen.add(cve);
    const container = anchor.closest("article, li, [class*='card'], [class*='feed'], [class*='item']") ?? anchor.parentElement;
    const title = cleanText(anchor.textContent) || cve;
    const summary = cleanText(container?.textContent || "") || title;
    const normalized = `https://www.tenable.com/cve/${cve}`;
    const id = `${source.id}-${cve}`;
    articles.push({ id, source_id: source.id, external_id: cve, original_url: normalized, normalized_url: normalized, title, summary, published_at: new Date().toISOString(), collected_at: new Date().toISOString(), origin: "imported" });
  }
  const groups = articles.map((article): StoryGroup => ({ id: `group-${article.id}`, headline: article.title, summary: article.summary, topics: topicFor(article.title, article.summary), status: "developing", origin: "imported", article_ids: [article.id] }));
  if (!articles.length) throw new Error("Tenable CVE page did not contain any recognizable CVE links. The page may require client-side rendering or its layout may have changed.");
  return { articles, groups };
}

async function fetchOneSource(source: Source, signal?: AbortSignal) {
  if (source.id === NVD_SOURCE.id) return fetchNvdSource(source);
  try {
    const isJson = source.id === "cisa-kev";
    const isTenable = source.id === "tenable-cve-newest" || source.id === "tenable-cve-updated";
    const response = await fetch(`/rss-proxy?url=${encodeURIComponent(source.feed_url!)}`, { signal, headers: { Accept: isJson ? "application/json" : "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html,application/xhtml+xml" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (isJson) {
      const parsed = parseCisaKev(await response.json(), source);
      recordAudit({ category: "Feed API request", action: "JSON feed request succeeded", source: source.name, request: source.feed_url!, details: `JSON feed parsed; ${parsed.articles.length} report(s) found.`, status: "Success" });
      return parsed;
    }
    const body = await response.text();
    let parsed: { articles: Article[]; groups: StoryGroup[] };
    if (isTenable) {
      try {
        parsed = parseFeed(body, source);
        if (!parsed.articles.length) throw new Error("No RSS items found");
      } catch {
        parsed = parseTenableCvePage(body, source);
      }
    } else {
      parsed = parseFeed(body, source);
    }
    recordAudit({ category: "Feed API request", action: isTenable ? "Tenable page request succeeded" : "RSS request succeeded", source: source.name, request: source.feed_url!, details: `${isTenable ? "Tenable CVE page" : "RSS feed"} parsed; ${parsed.articles.length} report(s) found.`, status: "Success" });
    return parsed;
  } catch (error) {
    recordAudit({ category: "Feed API request", action: source.id === "cisa-kev" ? "JSON feed request failed" : source.id.startsWith("tenable-cve-") ? "Tenable page request failed" : "RSS request failed", source: source.name, request: source.feed_url!, details: error instanceof Error ? error.message : "Unknown feed error", status: "Failed" });
    throw error;
  }
}
async function refreshFeeds(sourceId?: string) {
  if (inFlight && !sourceId) return inFlight;
  const run = async () => {
    const activeSources = sharedSources.filter((s) => s.is_active && s.feed_url && (!sourceId || s.id === sourceId));
    if (!activeSources.length) return;
    sharedLoading = true; sharedError = null; notify();
    const info = readRefreshInfo();
    const errors: string[] = [];
    const articleBySource = new Map<string, Article[]>();
    await Promise.all(activeSources.map(async (source) => {
      sharedRefreshingSources.add(source.id);
      notify();
      const attemptAt = new Date().toISOString();
      info[source.id] = { ...info[source.id], lastAttemptAt: attemptAt, error: null };
      try {
        const parsed = await fetchOneSource(source);
        articleBySource.set(source.id, parsed.articles);
        info[source.id] = { lastAttemptAt: attemptAt, lastSuccessAt: new Date().toISOString(), error: null };
        recordAudit({ category: "Feed refresh", action: "Feed refresh succeeded", source: source.name, request: source.feed_url ?? undefined, details: `Refresh completed; ${parsed.articles.length} report(s) returned. Individual report items are not listed in the Audit Log.`, status: "Success" });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Could not load feed";
        errors.push(`${source.name}: ${message}`);
        info[source.id] = { ...info[source.id], lastAttemptAt: attemptAt, error: message };
        recordAudit({ category: "Feed refresh", action: "Feed refresh failed", source: source.name, request: source.feed_url ?? undefined, details: message, status: "Failed" });
      } finally {
        sharedRefreshingSources.delete(source.id);
        notify();
      }
    }));
    writeRefreshInfo(info);
    if (sourceId) {
      const refreshedIds = new Set(articleBySource.keys());
      const retained = sharedArticles.filter((a) => !refreshedIds.has(a.source_id));
      const nvdCached = articleBySource.has(NVD_SOURCE.id) ? readNvdArticles() : [];
      sharedArticles = [...retained, ...[...articleBySource.values()].flat(), ...nvdCached];
    } else {
      const refreshedIds = new Set(articleBySource.keys());
      const retained = sharedArticles.filter((article) => !refreshedIds.has(article.source_id));
      const nvdCached = articleBySource.has(NVD_SOURCE.id) ? readNvdArticles() : [];
      sharedArticles = [...retained, ...[...articleBySource.values()].flat(), ...nvdCached];
    }
    const seenIds = new Set<string>();
    sharedArticles = sharedArticles.filter((a) => { if (seenIds.has(a.id)) return false; seenIds.add(a.id); return true; });
    const seen = new Set<string>();
    sharedArticles = sharedArticles.filter((a) => { const key = `${a.source_id}:${a.normalized_url.toLowerCase()}`; if (seen.has(key)) return false; seen.add(key); return true; });
    const byUrl = new Map<string, Article[]>();
    for (const article of sharedArticles) { const key = article.normalized_url.toLowerCase(); byUrl.set(key, [...(byUrl.get(key) ?? []), article]); }
    sharedGroups = [...byUrl.values()].map((groupArticles): StoryGroup => {
      const newest = [...groupArticles].sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
      return { id: `group-${newest.id}`, headline: newest.title, summary: newest.summary, topics: [...new Set(groupArticles.flatMap((a) => topicFor(a.title, a.summary)))], status: "developing", origin: "imported", article_ids: groupArticles.map((a) => a.id) };
    });
    // A successful global refresh timestamp advances only if every enabled feed succeeded.
    if (!errors.length) {
      sharedRefreshedAt = new Date().toISOString();
      try { window.localStorage.setItem(REFRESHED_AT_KEY, sharedRefreshedAt); } catch { /* Storage unavailable */ }
      window.dispatchEvent(new Event(REFRESH_EVENT));
    }
    sharedError = errors.length ? errors.join(" · ") : sharedArticles.length ? null : "No articles found in the enabled feeds.";
    sharedLoading = false; lastRefreshAttempt = Date.now(); notify();
  };
  if (!sourceId) {
    inFlight = run().finally(() => { inFlight = null; });
    return inFlight;
  }
  return run();
}
function initializeRefreshService() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const updateSources = () => { sharedSources = readSources(); notify(); };
  window.addEventListener(SOURCE_EVENT, updateSources);
  window.addEventListener("storage", updateSources);
  // Hydrate the cache with a single startup fetch; route changes never trigger refreshes.
  if (!lastRefreshAttempt) void refreshFeeds();
  refreshTimer = window.setInterval(() => {
    const info = readRefreshInfo();
    const now = Date.now();
    const due = sharedSources.filter((source) => source.is_active && source.feed_url && intervalMs(source) !== Infinity && (!info[source.id]?.lastAttemptAt || now - Date.parse(info[source.id].lastAttemptAt!) >= intervalMs(source)));
    for (const source of due) {
      if (scheduledRefreshesInFlight.has(source.id)) continue;
      scheduledRefreshesInFlight.add(source.id);
      void refreshFeeds(source.id).finally(() => scheduledRefreshesInFlight.delete(source.id));
    }
  }, REFRESH_INTERVAL_MS);
}
export function refreshRssSource(sourceId: string) { return refreshFeeds(sourceId); }
export function getRssSourceRefreshInfo() { return readRefreshInfo(); }
export function getRssRefreshIntervalMs() { return REFRESH_INTERVAL_MS; }
export function getNextScheduledRefresh() {
  const info = readRefreshInfo();
  const scheduled = sharedSources.filter((source) => source.is_active && source.feed_url && intervalMs(source) !== Infinity).map((source) => {
    const last = info[source.id]?.lastAttemptAt ?? info[source.id]?.lastSuccessAt;
    return { source, at: last && !Number.isNaN(Date.parse(last)) ? Date.parse(last) + intervalMs(source) : Date.now() };
  }).sort((a, b) => a.at - b.at);
  return scheduled[0] ?? null;
}

export function useCveFeed() {
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    initializeRefreshService();
    const listener = () => forceUpdate((n) => n + 1);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
  const refresh = useCallback(() => { void refreshFeeds(); }, []);
  return { articles: sharedArticles, storyGroups: sharedGroups, sources: sharedSources, loading: sharedLoading, error: sharedError, refreshingSources: [...sharedRefreshingSources], refreshedAt: sharedRefreshedAt, refresh };
}
