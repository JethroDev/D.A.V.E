import { recordAudit } from "@/lib/audit-log";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bookmark, LayoutDashboard, Menu, Moon, Newspaper, Rss, Settings, ShieldAlert, Bug, Sun, X, CalendarClock, BookOpen, Laptop, History, ClipboardList, ChevronDown, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { getNextScheduledRefresh } from "@/lib/useCveFeed";

const primaryNav = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/all-reports", label: "All Reports", icon: Newspaper },
  { to: "/my-product-vulnerabilities", label: "My Product Vulnerabilities", icon: ShieldAlert },
  { to: "/my-eol-products", label: "My EoL Products", icon: CalendarClock },
  { to: "/saved-reports", label: "Saved Reports", icon: Bookmark },
  { to: "/cves", label: "CVE\'s", icon: Bug },
  { to: "/tldr-cves", label: "TLDR CVE", icon: BookOpen },
] as const;
const settingsNav = [
  { to: "/documentation", label: "Documentation", icon: BookOpen },
  { to: "/sources", label: "Sources", icon: Rss },
  { to: "/my-environment", label: "My Environment", icon: Laptop },
  { to: "/change-log", label: "Change Log", icon: History },
  { to: "/audit-log", label: "Audit Log", icon: ClipboardList },
] as const;


export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [settingsExpanded, setSettingsExpanded] = useState(() => typeof window !== "undefined" && ["/documentation", "/sources", "/my-environment", "/change-log", "/audit-log"].includes(window.location.pathname));
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    try { return window.localStorage.getItem("signal-desk-theme-v1") === "dark"; } catch { return false; }
  });

  useEffect(() => {
    // Load the EndOfLife.date product catalogue when the app starts so the
    // My Environment product field can offer suggestions without becoming a select.
    let cancelled = false;
    const url = "https://endoflife.date/api/v1/products";
    void (async () => {
      try {
        const response = await fetch(`/rss-proxy?url=${encodeURIComponent(url)}`, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const items = Array.isArray(payload?.result) ? payload.result : Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
        const labels = [...new Set(items.map((item: { name?: unknown }) => typeof item?.name === "string" ? item.name.trim() : "").filter(Boolean))].sort((a, b) => a.localeCompare(b));
        if (!labels.length) throw new Error("The API response did not contain product labels.");
        if (cancelled) return;
        window.localStorage.setItem("signal-desk-eol-product-labels-v1", JSON.stringify({ labels, fetchedAt: new Date().toISOString() }));
        recordAudit({ category: "Lifecycle API request", action: "EndOfLife.date product catalogue loaded", source: "EndOfLife.date", request: url, details: `Loaded ${labels.length} product labels for My Environment suggestions.`, status: "Success" });
        window.dispatchEvent(new Event("signal-desk-eol-product-labels-updated"));
      } catch (error) {
        if (cancelled) return;
        recordAudit({ category: "Lifecycle API request", action: "EndOfLife.date product catalogue failed", source: "EndOfLife.date", request: url, details: `Could not load product labels: ${error instanceof Error ? error.message : "Unknown error"}. Previously cached labels, if any, are retained.`, status: "Failed" });
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try { window.localStorage.setItem("signal-desk-theme-v1", darkMode ? "dark" : "light"); } catch { /* storage may be unavailable */ }
  }, [darkMode]);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [lastRefresh, setLastRefresh] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try { return window.localStorage.getItem("signal-desk-feed-refreshed-at-v1"); } catch { return null; }
  });

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const updateLastRefresh = () => {
      try { setLastRefresh(window.localStorage.getItem("signal-desk-feed-refreshed-at-v1")); } catch { setLastRefresh(null); }
    };
    window.addEventListener("signal-desk-feed-refreshed", updateLastRefresh);
    window.addEventListener("storage", updateLastRefresh);
    return () => {
      window.removeEventListener("signal-desk-feed-refreshed", updateLastRefresh);
      window.removeEventListener("storage", updateLastRefresh);
    };
  }, []);

  const formattedLastRefresh = lastRefresh && !Number.isNaN(Date.parse(lastRefresh))
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(lastRefresh))
    : null;
  const nextScheduled = getNextScheduledRefresh();
  const remainingMs = nextScheduled ? Math.max(0, nextScheduled.at - clockNow) : null;
  const countdownTime = remainingMs === null ? "" : remainingMs > 60 * 60 * 1000
    ? `${String(Math.floor(remainingMs / 3600000)).padStart(2, "0")}:${String(Math.floor((remainingMs % 3600000) / 60000)).padStart(2, "0")}:${String(Math.floor((remainingMs % 60000) / 1000)).padStart(2, "0")}`
    : `${String(Math.floor(remainingMs / 60000)).padStart(2, "0")}:${String(Math.floor((remainingMs % 60000) / 1000)).padStart(2, "0")}`;
  const countdown = remainingMs === null ? "No scheduled feeds" : `${countdownTime} until ${nextScheduled?.source.name} refresh`;

  return (
    <div className="flex min-h-screen w-full">
      {open && <div className="fixed inset-0 z-30 bg-foreground/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-sidebar text-sidebar-foreground transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
          {darkMode ? <img src="/hacktheplanet-v2.svg" alt="Hack the Planet" className="size-7 shrink-0 object-contain" style={{ filter: "brightness(0) saturate(100%) invert(77%) sepia(91%) saturate(1778%) hue-rotate(57deg) brightness(111%) contrast(118%)" }} /> : <Radio className="size-5 text-signal" aria-label="D.A.V.E." /> }
          <span className="font-semibold tracking-tight">D.A.V.E.</span>
          <button className="ml-auto md:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {primaryNav.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} activeOptions={{ exact: true }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm opacity-80 hover:bg-sidebar-accent hover:opacity-100"
              activeProps={{ className: "bg-sidebar-accent opacity-100 font-medium" }}>
              <Icon className="size-4" /> {label}
            </Link>
          ))}
          <button type="button" onClick={() => setSettingsExpanded((value) => !value)} aria-expanded={settingsExpanded} className={cn("flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm opacity-80 hover:bg-sidebar-accent hover:opacity-100", settingsExpanded && "bg-sidebar-accent opacity-100 font-medium")}>
            <Settings className="size-4" /> <span className="flex-1">Settings</span><ChevronDown className={cn("size-4 transition-transform", settingsExpanded && "rotate-180")} />
          </button>
          {settingsExpanded && <div className="ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
            {settingsNav.map(({ to, label, icon: Icon }) => <Link key={to} to={to} onClick={() => setOpen(false)} activeOptions={{ exact: true }} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm opacity-80 hover:bg-sidebar-accent hover:opacity-100" activeProps={{ className: "bg-sidebar-accent opacity-100 font-medium" }}><Icon className="size-4" /> {label}</Link>)}
          </div>}
        </nav>
        <div className="m-3 rounded-md border border-sidebar-border p-3 text-xs leading-relaxed">
          <p className="mb-1 flex items-center gap-2 font-medium text-signal"><span className="inline-block size-2 rounded-full bg-signal" /> Last refresh</p>
          <p className="text-sidebar-foreground/80" aria-live="polite">
            {formattedLastRefresh ?? "Not refreshed yet"}
          </p>
          <p className="mt-1 text-sidebar-foreground/60" aria-live="polite">{countdown}</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur">
          <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <span className="font-semibold md:hidden">D.A.V.E.</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">{darkMode ? "H4Ckz0r5 M0d3" : "Light mode"}</span>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => { const next = !darkMode; setDarkMode(next); recordAudit({ category: "Appearance", action: "Theme changed", details: `Switched to ${next ? "dark" : "light"} mode.`, status: "Success" }); }}
              className={cn("relative inline-flex h-7 w-12 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", darkMode ? "border-[#00FF00] bg-[#00FF00]/20" : "border-border bg-muted")}
            >
              <span className={cn("inline-flex size-5 items-center justify-center rounded-full shadow-sm transition-transform", darkMode ? "translate-x-6 bg-[#00FF00] text-black" : "translate-x-1 bg-background text-foreground")}>
                {darkMode ? <Moon className="size-3" /> : <Sun className="size-3" />}
              </span>
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}
