# apps.site.Packages — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of package navigation, catalog loading, overview and guide rendering, and API reference views.

## API reference misreports a damaged response as an unbuilt reference

`apps/site/Packages/reference/Reference.tsx:24` converts every JSON decoding failure on a successful response into the unbuilt state. That state also handles an expected HTML fallback from a development server, but a malformed or truncated generated JSON response receives the same advice to build the reference. Distinguish the known fallback from a failed JSON response so the reader sees a load error for a reference that exists but could not be read.
