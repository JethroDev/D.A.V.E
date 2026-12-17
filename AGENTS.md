<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Sample data lives in src/lib/sample-data.ts with types mirroring db/schema.sql; every record carries `origin` ("sample" | "imported") so the UI can label it. Why: real imports must be distinguishable.
- Planned DB schema is db/schema.sql (not applied until the user approves the backend). Dedup = unique normalized_url + unique (source_id, external_id).
- App shell (sidebar) wraps <Outlet /> in src/routes/__root.tsx via src/components/AppShell.tsx.
