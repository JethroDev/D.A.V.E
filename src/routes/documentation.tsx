import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, Bookmark, Bug, CalendarClock, CheckCircle2, Clock3, FileSpreadsheet, FileText, Moon, Radio, RefreshCw, Rss, Search, ShieldAlert, ShieldCheck, Sun, Workflow, Laptop } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/documentation")({
  head: () => meta("Documentation", "Guide to D.A.V.E. features, pages, refresh behavior and local data."),
  component: Documentation,
});

const features = [
  { title: "Overview", icon: Activity, description: "Shows only unread reports from configured RSS feeds. Use Mark as read to clear an item from Overview; read state is saved against the article URL so the same report remains read after a feed refresh. All reports remain available on All Reports.", link: "/" as const, linkLabel: "Open Overview" },
  { title: "CVE’s", icon: Bug, description: "Browse unique CVE identifiers aggregated from enabled feeds. Filter to the CISA KEV Catalog, filter by CVSS score category, search by CVE or inferred product, and page through results. Expand the report count to see the original source reports. Product names are inferred from report text when identifiable and may be blank when the source does not clearly name a product.", link: "/cves" as const, linkLabel: "Browse CVEs" },
  { title: "TLDR CVE", icon: ShieldAlert, description: "Review the dedicated TLDR CVE feed, kept separate from the main vulnerability aggregation. A CVE (Common Vulnerabilities and Exposures) is a public identifier assigned to a specific cybersecurity vulnerability, giving security teams, vendors and researchers a shared name for the same issue. For example, CVE-2024-12345 identifies one particular reported vulnerability; the identifier itself does not tell you how dangerous the issue is or whether your systems are affected. Each feed entry can include the affected product, CVE identifier, verdict, scare level, exploit status, observed attacks and CISA KEV status. Use the search box and filters to narrow entries by product, CVE, exploit, attacks, KEV, verdict, scare or publication time. When reviewing an entry, check affected products and versions, severity (often expressed as a CVSS score), whether a fix is available, and whether exploitation is known. Prioritise based on your own exposure, not the identifier alone.", link: "/tldr-cves" as const, linkLabel: "Open TLDR CVE" },
  { title: "All Reports", icon: FileText, description: "Browse reports collected from your configured RSS feeds. Use the available search and filters to narrow down items, including a tag filter for “N/A for my Environment” and “Fixed in my Environment.” You can remove a tag from a report here to make it appear again on My Product Vulnerabilities. Severity strips use red for Critical, orange for High, yellow for Medium, green for Low, and white when no severity is detected.", link: "/all-reports" as const, linkLabel: "Browse reports" },
  { title: "My Product Vulnerabilities", icon: ShieldAlert, description: "Compares RSS report titles and summaries with product names in your My Environment inventory. Matches are case-insensitive. Use the tag-status filter to switch between current untagged matches, historical tagged matches, or all matching reports. Use the bulk action to tag all matching reports as “N/A for my Environment”, or tag an individual report as “N/A for my Environment” or “Fixed in my Environment” to hide it from the default current-items view without removing it from All Reports. Use the tag filter in All Reports to find tagged reports and remove a tag to make a report appear here again. This is keyword matching, not a definitive vulnerability assessment, and it does not validate installed versions against affected versions.", link: "/my-product-vulnerabilities" as const, linkLabel: "Review product matches" },
  { title: "My EoL Products", icon: CalendarClock, description: "Looks up release dates, active-support end dates, security-support end dates, latest release versions, and lifecycle status from EndOfLife.date for products and versions in your inventory. Green means supported/current, orange warns of a support transition or an end date within 180 days, and red means end of life. Use Refresh data to request updated information; unmatched products or versions need review.", link: "/my-eol-products" as const, linkLabel: "Review lifecycle dates" },
  { title: "Sources", icon: Rss, description: "Manage RSS feeds including CVE.now, CVEFeed.io, pwn.watch, NCSC-NL, SubZer0, CISA ICS Advisories, the CISA KEV JSON feed, Tenable CVE - Newest, Tenable CVE - Updated, and The Hacker News, Security.nl, and the NVD CVE API source, inspect connection status and report counts, see each source's last successful refresh, enable or disable individual sources, refresh one enabled source, refresh all enabled sources, or remove a source. All configured feeds are disabled on first startup and must be enabled manually. New feeds default to a four-hour refresh schedule. Tenable CVE sources retrieve CVE links from the Tenable feed listing pages; they are web pages rather than RSS XML feeds. NVD CVE API 2.0 is also opt-in. The green checkmark enables a feed and the red cross disables it; the control for the current state is greyed out. Disabled feeds show a Disabled label instead of a refresh date and are skipped by scheduled and manual refreshes. A failed refresh should not replace the last successful refresh timestamp.", link: "/sources" as const, linkLabel: "Manage RSS sources" },
  { title: "Saved Reports", icon: Bookmark, description: "Keep reports bookmarked for later reference. Saved items are stored in this browser, so they are not automatically shared with another browser or computer.", link: "/saved-reports" as const, linkLabel: "Open saved items" },
  { title: "My Environment", icon: Laptop, description: "Manage the products and versions in your environment. Upload an Excel workbook with Product and Version columns, add rows manually, sort by product, version or date added, and remove individual rows. The Product textbox offers suggestions from the EndOfLife.date product catalogue loaded when the app opens, but remains free text so products outside the catalogue can still be entered. The date added is recorded automatically and cannot be edited. Importing a workbook replaces the current inventory.", link: "/my-environment" as const, linkLabel: "Manage environment" },
  { title: "Audit Log", icon: ShieldCheck, description: "Search a read-only, timestamped record of feed configuration changes, RSS, JSON and API requests, refresh results and errors, aggregate report counts, report-tag changes, inventory changes, saved-report changes, and theme changes. Exact request URLs are shown when applicable; individual feed items are not listed. Use the Category / action dropdown and search field to narrow the results; the table wraps long values to fit the page. Records are stored in this browser and capped at 5,000 entries. Use Truncate log to clear the stored audit history; the table is paginated at 50 entries by default.", link: "/audit-log" as const, linkLabel: "View audit log" },
];

function Documentation() {
  return <div className="space-y-8">
    <PageHeader title="Documentation" description="A practical guide to D.A.V.E., its pages, data sources and refresh behavior." />

    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-3 text-primary"><Radio className="size-6" /></div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">What is D.A.V.E.?</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground"><strong>D.A.V.E.</strong> stands for <strong>Dynamic Aggregate of Vulnerabilities and Endoflife</strong>. The name describes the app’s purpose: aggregating vulnerability intelligence and product end-of-life information in one place.</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">D.A.V.E. brings security and technology reports from RSS feeds into one place. You can review reports, identify items that mention products in your inventory, check product lifecycle dates, and save useful items for later.</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">The CVE’s page consolidates unique CVE identifiers found in the currently loaded feeds, highlights CVEs added in the last 30 days and those listed in CISA’s Known Exploited Vulnerabilities catalog, and lets you expand each CVE to review its source reports.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-3"><RefreshCw className="mb-2 size-5 text-primary"/><p className="text-sm font-medium">RSS monitoring</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Scheduled and manual feed refreshes.</p></div>
            <div className="rounded-lg border p-3"><ShieldCheck className="mb-2 size-5 text-primary"/><p className="text-sm font-medium">Inventory awareness</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Find reports that mention your products.</p></div>
            <div className="rounded-lg border p-3"><CalendarClock className="mb-2 size-5 text-primary"/><p className="text-sm font-medium">Lifecycle dates</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Check support and security end dates.</p></div>
          </div>
        </div>
      </div>
    </section>

    <section className="space-y-3">
      <div><h2 className="text-lg font-semibold">Pages and features</h2><p className="mt-1 text-sm text-muted-foreground">Select a page name to open it.</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        {features.map(({ title, icon: Icon, description, link, linkLabel }) => <article key={title} className="flex flex-col rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2"><div className="rounded-md bg-muted p-2"><Icon className="size-4"/></div><h3 className="font-semibold">{title}</h3></div>
          <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{description}</p>
          <Link to={link} className="mt-4 inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">{linkLabel} <span aria-hidden="true">→</span></Link>
        </article>)}
      </div>
    </section>

    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2"><Clock3 className="size-5 text-primary"/><h2 className="text-lg font-semibold">RSS refresh schedule</h2></div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Enabled feeds refresh automatically according to each source schedule while D.A.V.E. is open. The default schedule for new sources is four hours. Disabled feeds are skipped. Moving between pages should not trigger a new refresh. You can refresh an individual enabled feed from Sources or use Refresh all for a manual refresh of enabled feeds.</p>
      <ol className="mt-4 space-y-3 text-sm">
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">1</span><span><strong>Initial load:</strong> the app loads feed data so reports are available.</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">2</span><span><strong>Scheduled refresh:</strong> each enabled source is checked against its configured interval (15 minutes, 30 minutes, 60 minutes, 2 hours, 4 hours, or Manual).</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">3</span><span><strong>Manual refresh:</strong> use the controls on Sources to refresh one enabled feed or all enabled feeds immediately. Disabled feeds are skipped.</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">4</span><span><strong>Refresh status:</strong> the lower-left sidebar area shows the last successful full refresh and a countdown to the next scheduled refresh.</span></li>
      </ol>
      <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Refreshes only run while the app is open in a browser. This is a local-browser schedule, not a background server service. If the computer sleeps or the app is closed, refreshes pause.</div>
    </section>

    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-primary"/><h2 className="text-lg font-semibold">Preparing your Excel inventory</h2></div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Open My Environment and upload an .xlsx or .xls workbook. D.A.V.E. reads the first worksheet only. The first row must contain column headers named <strong>Product</strong> and <strong>Version</strong> (case-insensitive). Each row should describe a product and its installed version.</p>
      <div className="mt-4 overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Product</th><th className="p-3">Version</th></tr></thead><tbody className="divide-y"><tr><td className="p-3">PHP</td><td className="p-3">8.2</td></tr><tr><td className="p-3">Example Product</td><td className="p-3">4.1.0</td></tr></tbody></table></div>
      <p className="mt-3 text-xs text-muted-foreground">Example rows only. Inventory is stored in browser local storage and is specific to the browser profile and local app origin. Uploading a new workbook replaces the previously stored inventory. Manually added rows receive an automatic date/time that cannot be edited; click column headings to sort and use the remove control to delete individual rows.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Data, privacy and appearance</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-4"><div className="flex items-center gap-2"><Search className="size-4 text-primary"/><h3 className="font-semibold">Matching and severity</h3></div><p className="mt-2 text-sm leading-6 text-muted-foreground">Product vulnerability matches use product-name keywords in report titles and summaries. Severity strips use explicit severity terms where detected, otherwise a labeled CVSS score: Critical / 9.0–10.0 red; High / 7.0–8.9 orange; Medium / 4.0–6.9 yellow; Low / 0.1–3.9 green; otherwise white. Treat these as triage hints and verify against the original advisory.</p></div>
        <div className="rounded-xl border bg-card p-4"><div className="flex items-center gap-2"><Sun className="size-4 text-primary"/><Moon className="size-4 text-primary"/><h3 className="font-semibold">Light and dark mode</h3></div><p className="mt-2 text-sm leading-6 text-muted-foreground">Use the slide switch in the top-right corner to switch themes. Light mode keeps the default color scheme; dark mode uses a dark background, Hacker Green accents, and the supplied Hack the Planet logo in the sidebar. Your choice is saved in this browser.</p></div>
        <div className="rounded-xl border bg-card p-4"><div className="flex items-center gap-2"><Bookmark className="size-4 text-primary"/><h3 className="font-semibold">Browser-local data</h3></div><p className="mt-2 text-sm leading-6 text-muted-foreground">Read-report state, saved reports, inventory, theme preference and refresh timestamps are stored in browser local storage. They are not automatically synchronized across devices or browsers. Clearing site data may remove them.</p></div>
        <div className="rounded-xl border bg-card p-4"><div className="flex items-center gap-2"><Workflow className="size-4 text-primary"/><h3 className="font-semibold">External services and limitations</h3></div><p className="mt-2 text-sm leading-6 text-muted-foreground">RSS content comes from configured feeds. The NVD CVE API imports the previous 30 days on first refresh and then requests CVEs published since its last successful refresh. NVD date queries are split into windows of at most 120 days, with up to 2,000 records requested per window. CVE identifiers are shown on report cards when available. My EoL Products uses EndOfLife.date lifecycle data and refreshes only when you request it; each underlying API call is recorded in Audit Log. Feed availability, product mapping and source content affect results; always open the original advisory before making security decisions.</p></div>
      </div>
    </section>

    <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary"/><div><h2 className="font-semibold">Suggested first steps</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Check your RSS feeds on Sources, upload the Product/Version workbook in My Environment, then review My Product Vulnerabilities and My EoL Products. Use All Reports to search the broader feed and save useful items for follow-up.</p></div></div>
    </section>
  </div>;
}
