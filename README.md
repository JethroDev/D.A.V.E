# D.A.V.E. – Dynamic Aggregate of Vulnerabilities and Endoflife

![IMPORTANT](https://img.shields.io/badge/IMPORTANT-red) The interface was build with Lovable (AI), and the application was vibe-coded with ChatGPT.

**A self-hosted security intelligence dashboard for monitoring vulnerabilities, security advisories, exploits and emerging cyber threats.**

![alt text](https://github.com/JethroDev/D.A.V.E/blob/main/Screenshots/Overview.png?raw=true)


D.A.V.E. (Dynamic Aggregate of Vulnerabilities and Endoflife) is a security intelligence platform designed to bring vulnerability information, security advisories and threat intelligence together in one central location.

It aggregates information from multiple RSS feeds and security sources, providing a unified overview of relevant vulnerabilities, emerging threats and security developments.

D.A.V.E. is designed for security professionals, system administrators, IT teams and anyone who wants to maintain better visibility of the vulnerability landscape.

---

## Features

### 📊 Overview Dashboard

The Overview page provides a central summary of the security information collected by D.A.V.E.

Features include:

- Total number of imported CVEs in the last 24 hours.
- Total number of imported CVEs during the current month.
- Total number of imported CVEs during the current year.
- Quick access to reports, configured feeds and saved reports.

Statistics are calculated using the information available to the application.

### 📰 RSS Feed Aggregation

D.A.V.E. supports multiple RSS feeds, allowing security-related information from different providers to be collected in one place.

Features include:

- Centralized feed management.
- Adding and removing RSS sources.
- Configurable feed settings.
- All Reports overview.
- Filtering reports by source.
- Saved reports for later reference.

The application includes out-of-the-box support for thread intelligence sources such as:

- CISA.gov ICS Advisories (https://www.cisa.gov/cybersecurity-advisories/ics-advisories.xml)
- CISA.gov KEV (https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json)
- Cloudflare CVE's (https://radar.cloudflare.com/zero-wire/cves/feed)
- Cloudflare Zero-Wire (https://radar.cloudflare.com/zero-wire/feed)
- CVE.now (https://cve.now/feed)
- CVEFeed.io (https://cvefeed.io/rssfeed/latest.xml)
- Darkweb Informer (https://darkwebinformer.com/rss/)
- NCSC-NL (https://advisories.ncsc.nl/rss/advisories)
- NVD CVE API 2.0 (https://services.nvd.nist.gov/rest/json/cves/2.0/)
- pwn.watch (https://pwn.watch/all/feed.xml)
- Security.nl (https://www.security.nl/rss/headlines.xml)
- SubZer0 (https://iliya-bashrc.github.io/SubZer0/feed.xml)
- Tenable CVE - Newest (https://www.tenable.com/cve/feeds?sort=newest)
- Tenable CVE - Updated (https://www.tenable.com/cve/feeds?sort=updated)
- The Hacker News (https://feeds.feedburner.com/TheHackersNews)

Additional RSS sources can be configured through the Sources page.

### 🔎 TLDR CVE Intelligence

The TLDR CVE page provides a dedicated overview of vulnerabilities and their associated risk information.

It uses the TLDR CVE RSS feed and displays additional metadata to help users understand the urgency and relevance of individual vulnerabilities.

Each feed entry can include:

| Property | Description |
|---|---|
| Product | The affected product or technology. |
| CVE | The associated CVE identifier. |
| Verdict | Recommended patching priority. |
| Scare | Overall urgency classification. |
| Exploit | Availability of public exploit code. |
| Attacks | Whether attacks have been observed in the wild. |
| KEV | Whether the vulnerability appears on CISA's Known Exploited Vulnerabilities list. |

#### Verdict classifications

- 🔴 Patch now
- 🔴 Harden now
- 🟡 Patch now if…
- 🟢 Next cycle
- ⚪ Watching

#### Scare classifications

- 🟢 Shrug
- 🟡 Keep an eye on it
- 🟠 Check today
- 🔴 Drop everything

#### Exploit classifications

- 🔴 Public exploit code is out
- 🟠 Shown working, code not public
- 🟢 No public exploit

#### Attack classifications

- 🔴 Attacks seen in the wild
- 🟢 No attacks seen yet

#### CISA KEV

Vulnerabilities identified as being on CISA's Known Exploited Vulnerabilities list receive a dedicated indicator.

#### Search and filtering

The TLDR CVE page includes search and filtering capabilities.

Users can search across:

- Product names.
- CVE identifiers.
- Exploit classifications.
- Attack classifications.
- KEV information.

Available filters include:

- Time period: Last 24 hours, Last 48 hours and Last 7 days.
- Verdict.
- Scare.
- Exploit.
- Product.

Filters can be combined to narrow down relevant vulnerabilities.

### 📁 Reports and Saved Reports

D.A.V.E. provides centralized report management.

Features include:

- Browse all imported reports.
- Filter reports by RSS source.
- Save interesting reports for later review.
- Access previously saved reports.
- Keep security information organized in one place.

### ⚙️ Source Management

The Sources page allows users to manage the RSS feeds used by D.A.V.E.

Features include:

- Add new RSS feeds.
- Configure feed names and URLs.
- Remove unwanted feeds.
- Confirm deletions before removing a source.

### 📦 Product and Version Inventory

D.A.V.E. includes product and version inventory functionality to help maintain visibility of technologies and versions being tracked.

This provides a foundation for connecting vulnerability intelligence with the products and software versions relevant to an environment.

### 📚 Documentation

The application includes a documentation section explaining its functionality, data sources and vulnerability-related concepts.

---

## Data Sources

D.A.V.E. can collect information from multiple security intelligence providers.

The availability and completeness of information depend on the configured sources and their respective feeds.

---

## Technology Stack

D.A.V.E. is built using modern web technologies.

The project includes:

- React
- TypeScript
- TanStack Start
- Vite
- Tailwind CSS
- Recharts
- RSS/XML feed parsing
- Browser local storage

The interface was build with Lovable, and the application was vibe-codes with ChatGPT.

---

## Installation

### Requirements

Before installing D.A.V.E., make sure you have:

- Node.js (LTS recommended).
- npm.
- Git (optional).

### 1. Clone the repository

```bash
git clone https://github.com/JethroDev/D.A.V.E..git
```

### 2. Enter the project directory

```bash
cd DAVE
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

Open the local address displayed in your terminal.

### 5. Open the app

Use a browser to navigate to: http://localhost:8080/sources

---

## Privacy and Data Storage

D.A.V.E. is designed primarily as a personal, locally operated application.

Application data such as saved reports, source configurations, preferences and audit information is stored in browser local storage.

This means:

- Application data is associated with the browser and device being used.
- Data is not automatically synchronized between different browsers or devices.
- Clearing browser storage can result in loss of locally stored application data.
- External RSS and security intelligence providers may receive normal connection metadata when their services are accessed.

**Important:** Browser local storage is not encrypted by the application. Avoid storing passwords, credentials, API keys or other sensitive information in application fields.

---

## Security Considerations

D.A.V.E. is intended for personal or controlled local use.

Before exposing the application to a wider network or the public internet, additional security measures should be implemented.

These may include:

- Authentication and authorization.
- HTTPS.
- Secure production feed proxy infrastructure.
- Network access restrictions.
- Regular dependency updates.
- Monitoring and logging.

The development-server RSS proxy is not intended to serve as a publicly exposed production API.

---

## Contributing

Contributions, suggestions and bug reports are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a pull request.

---

## Roadmap

Some potential future improvements include:

- More advanced vulnerability correlation.
- Product and version-based vulnerability matching.
- Automated vulnerability prioritization.
- Additional threat intelligence integrations.
- Exportable reports.
- Data backup and restoration.
- Improved dashboard analytics.
- Authentication and multi-user support.

---

## License

D.A.V.E. is released under the MIT License.

---

## Disclaimer

D.A.V.E. is an informational security intelligence tool.

It aggregates information from external sources and presents it in a centralized dashboard.

It does not replace professional vulnerability assessments, security monitoring, penetration testing or incident response processes.

Always verify vulnerability information against authoritative sources before making security decisions.

JethroDev or any of the contributors are not not liable for any loss or damage resulting from its use.

---

**D.A.V.E. – Dynamic Aggregate of Vulnerabilities and Endoflife**

*Bringing vulnerability intelligence and security awareness together.*
