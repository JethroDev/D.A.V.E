import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function rssProxy(): Plugin {
  return {
    name: "signal-desk-rss-proxy",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/rss-proxy?")) return next();
        try {
          const requestUrl = new URL(req.url, "http://localhost");
          const target = requestUrl.searchParams.get("url");
          if (!target) { res.statusCode = 400; res.end("Missing feed URL"); return; }
          const parsed = new URL(target);
          if (!(parsed.protocol === "http:" || parsed.protocol === "https:")) { res.statusCode = 400; res.end("Only HTTP and HTTPS feeds are supported"); return; }

          const accept = typeof req.headers.accept === "string" ? req.headers.accept : "application/rss+xml, application/atom+xml, application/xml, text/xml, application/json, */*";
          let lastError: unknown;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const response = await fetch(parsed, {
                headers: { Accept: accept, "User-Agent": "SignalDeskRSSReader/1.1" },
                signal: AbortSignal.timeout(45000),
              });
              if (RETRYABLE_STATUSES.has(response.status) && attempt < 2) {
                await response.arrayBuffer().catch(() => undefined);
                await sleep(800 * (attempt + 1));
                continue;
              }
              if (!response.ok) {
                res.statusCode = response.status;
                res.setHeader("Content-Type", response.headers.get("content-type") || "text/plain; charset=utf-8");
                res.end(`Upstream feed request failed (${response.status})${response.statusText ? ` ${response.statusText}` : ""}`);
                return;
              }
              res.statusCode = response.status;
              res.setHeader("Content-Type", response.headers.get("content-type") || (parsed.pathname.includes("/cves/") ? "application/json; charset=utf-8" : "application/xml; charset=utf-8"));
              res.setHeader("Access-Control-Allow-Origin", "*");
              res.end(Buffer.from(await response.arrayBuffer()));
              return;
            } catch (error) {
              lastError = error;
              if (attempt < 2) { await sleep(800 * (attempt + 1)); continue; }
            }
          }
          res.statusCode = 502;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(`Could not fetch upstream feed after 3 attempts: ${lastError instanceof Error ? lastError.message : "unknown network error"}`);
        } catch (error) {
          res.statusCode = 502;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(error instanceof Error ? `Could not fetch feed: ${error.message}` : "Could not fetch feed");
        }
      });
    },
  };
}

export default defineConfig({
  vite: { plugins: [rssProxy()] },
  tanstackStart: { server: { entry: "server" } },
});
