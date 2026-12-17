import type { Article, StoryGroup } from "@/lib/sample-data";

export type ReportSeverity = "critical" | "high" | "medium" | "low" | "default";

const colors: Record<ReportSeverity, string> = {
  critical: "#ff3030",
  high: "#ff8c00",
  medium: "#ffd600",
  low: "#00d65a",
  default: "#ffffff",
};

/** Determine the strongest severity indicated by report text, preferring explicit labels over CVSS scores. */
export function getReportSeverity(text: string): ReportSeverity {
  const content = text.toLowerCase();
  // NCSC-NL encodes impact levels in square brackets, e.g. [M/H].
  // Use the highest letter present anywhere in the bracketed codes.
  const bracketCodes = [...text.matchAll(/\[([CHML](?:\/[CHML])*)\]/gi)].flatMap((match) => match[1].toUpperCase().split("/"));
  if (bracketCodes.length) {
    const rank: Record<string, ReportSeverity> = { C: "critical", H: "high", M: "medium", L: "low" };
    return bracketCodes.map((code) => rank[code]).sort((a, b) => ["critical", "high", "medium", "low"].indexOf(a) - ["critical", "high", "medium", "low"].indexOf(b))[0] ?? "default";
  }
  const explicit: ReportSeverity[] = [];
  if (/\bcritical\b/.test(content)) explicit.push("critical");
  if (/\bhigh\b/.test(content)) explicit.push("high");
  if (/\bmedium\b/.test(content)) explicit.push("medium");
  if (/\blow\b/.test(content)) explicit.push("low");
  if (explicit.length) {
    const rank: ReportSeverity[] = ["critical", "high", "medium", "low"];
    return rank.find((severity) => explicit.includes(severity)) ?? "default";
  }

  // CVE.now can announce a score revision. The new value supersedes the old value.
  const changed = [...text.matchAll(/\bcvss(?:\s+score)?\s+(?:has\s+)?changed\s+from\s+(10(?:\.0)?|[0-9](?:\.\d+)?)\s+to\s+(10(?:\.0)?|[0-9](?:\.\d+)?)/gi)];
  const revisedScore = changed.length ? Number(changed[changed.length - 1][2]) : null;
  const scores = [...text.matchAll(/\bcvss(?:\s*(?:v[234](?:\.\d)?)?)?(?:\s+score)?\s*[:=]?\s*(10(?:\.0)?|[0-9](?:\.\d+)?)/gi)]
    .map((match) => Number(match[1]))
    .filter((score) => score >= 0 && score <= 10);
  if (revisedScore !== null && revisedScore >= 0 && revisedScore <= 10) scores.push(revisedScore);
  if (!scores.length) return "default";
  const score = revisedScore !== null ? revisedScore : Math.max(...scores);
  if (score >= 9) return "critical";
  if (score >= 7) return "high";
  if (score >= 4) return "medium";
  return "low";
}

export function getStorySeverity(story: StoryGroup, articles: Article[]): ReportSeverity {
  const related = story.article_ids
    .map((id) => articles.find((article) => article.id === id))
    .filter((article): article is Article => Boolean(article));
  // Use the strongest result across the grouped reports and the combined story text.
  const severities = [
    ...related.map((article) => article.severity === "none" ? "default" as ReportSeverity : article.severity ?? "default"),
    getReportSeverity(`${story.headline} ${story.summary}`),
    ...related.map((article) => getReportSeverity(`${article.title} ${article.summary}`)),
  ];
  const rank: ReportSeverity[] = ["critical", "high", "medium", "low", "default"];
  const textSeverity = rank.find((severity) => severities.includes(severity)) ?? "default";
  // NVD's CVSS 4.0 baseScore is a fallback only when the report text has no severity indication.
  if (textSeverity !== "default") return textSeverity;
  const scores = related.map((article) => article.cvssBaseScore).filter((score): score is number => typeof score === "number" && score >= 0 && score <= 10);
  if (!scores.length) return "default";
  const score = Math.max(...scores);
  if (score === 0) return "default"; // CVSS None
  if (score >= 9) return "critical";
  if (score >= 7) return "high";
  if (score >= 4) return "medium";
  return "low";
}

export function getSeverityColor(severity: ReportSeverity): string {
  return colors[severity];
}
