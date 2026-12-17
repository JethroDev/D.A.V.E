import { recordAudit } from "@/lib/audit-log";
import { useEffect, useState } from "react";

export const REPORT_TAGS = ["N/A for my Environment", "Fixed in my Environment"] as const;
export type ReportTag = (typeof REPORT_TAGS)[number];
const KEY = "signal-desk-report-tags-v1";
const EVENT = "signal-desk-report-tags-changed";
export type ReportTags = Record<string, ReportTag>;

export function readReportTags(): ReportTags {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, ReportTag] => REPORT_TAGS.includes(entry[1] as ReportTag)));
  } catch { return {}; }
}
export function setReportTag(id: string, tag: ReportTag | "", reportTitle?: string) {
  const tags = readReportTags();
  const previous = tags[id] ?? "";
  if (tag) tags[id] = tag; else delete tags[id];
  localStorage.setItem(KEY, JSON.stringify(tags));
  if (previous !== tag) recordAudit({ category: "Report tagging", action: tag ? "Report tagged" : "Report tag removed", details: tag ? `Report “${reportTitle || id}” (${id}) tagged “${tag}”.` : `Tag removed from report “${reportTitle || id}” (${id})${previous ? ` (previous tag: “${previous}”)` : ""}.`, status: "Success" });
  window.dispatchEvent(new Event(EVENT));
}
export function useReportTags() {
  const [tags, setTags] = useState<ReportTags>({});
  useEffect(() => {
    const load = () => setTags(readReportTags());
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener("storage", load); };
  }, []);
  return tags;
}
