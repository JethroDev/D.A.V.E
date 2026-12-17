# Dependency maintenance release notes

This release refreshes several dependencies and addresses known issues in the previous dependency set.

## Changes

- Vite is pinned to 8.1.7, which includes fixes for advisories affecting 8.1.5.
- React and React DOM are aligned on 19.2.9.
- Recharts is upgraded to 3.11.x. The application chart wrapper was reviewed; no app-specific use of removed Recharts internal state APIs was found.
- jsdom is upgraded to 27.4.x, which removes the deprecated `abab`, `domexception`, and `whatwg-encoding` dependency chain from jsdom 20.
- ESLint and `@eslint/js` move to the supported ESLint 10 line; `eslint-plugin-react-hooks` is upgraded to a release that supports ESLint 10.
- SheetJS is installed from its official 0.20.3 CDN tarball rather than the stale public npm registry release 0.18.5. This preserves the existing `xlsx` import/API while using the upstream patched release.
- Node.js minimum is documented as 20.19.0.

## Install and verify

This project uses npm in its local setup instructions. From the directory containing `package.json`, run:

```sh
rm -rf node_modules package-lock.json
npm install
npm audit
npm run lint
npm test
npm run build
```

On Windows PowerShell, use `Remove-Item -Recurse -Force node_modules, package-lock.json` in place of `rm -rf`.

The install will create a fresh `package-lock.json` for your machine. Keep that file in source control so subsequent installs are reproducible. The SheetJS tarball is hosted on the official SheetJS CDN, so the first install requires access to `cdn.sheetjs.com`.

## Important verification note

The supplied project archive did not include an npm `package-lock.json`, and this build environment could not reach the npm registry to resolve and install packages. Therefore this release contains the dependency manifest updates but has not been through a fresh install, `npm audit`, lint, tests, or production build here. Please share the resulting `npm audit` report if any advisories remain; the exact advisory paths and patched-version ranges are needed to identify remaining transitive issues safely.
