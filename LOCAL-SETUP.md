# Running Signal Desk locally with the CVE.now feed

This version replaces the dashboard's visible demo feed with live entries from
https://cve.now/feed. It fetches the feed when a page opens and when you press
**Refresh**. It does not require Supabase or an API key.

## Requirements

- Node.js 20.19+, 22.13+, or newer (Node.js LTS 22 is recommended).
- Internet access while the app is running.

## Install and run

1. Extract this ZIP to a folder such as `C:\\signal-desk`.
2. Open PowerShell or Terminal in that folder (the folder containing `package.json`).
3. Install dependencies:

   ```sh
   npm install
   ```

4. Start the local development server:

   ```sh
   npm run dev
   ```

5. Open the localhost URL printed in the terminal, usually `http://localhost:5173`.

## What changed

- The Overview, All Stories, Topics, Sources, and Saved Stories pages read the
  live CVE.now feed instead of the previous illustrative story groups.
- Vite proxies `/cve-feed` to `https://cve.now/feed`, avoiding browser CORS
  restrictions during local development.
- Refresh buttons re-fetch the feed.
- Identical normalized URLs are deduplicated within each fetch.
- Feed items are displayed as individual CVE advisories. This first version does
  **not** infer that different CVEs are the same underlying incident, and it does
  not persist imported items in a database. Saved-story state remains browser-local.
- The local Vite proxy is for local development. If you deploy the app, you will
  need a server-side feed endpoint or equivalent hosting configuration.

## Troubleshooting

- If the page shows a feed error, confirm that `https://cve.now/feed` opens in
  your browser and that your machine has internet access.
- Stop and restart `npm run dev` after changing `vite.config.ts`.
- If dependencies fail to install, use a current Node.js LTS release and run
  `npm install` again.
