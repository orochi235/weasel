## The reference tab keeps showing the previous API build after a local rebuild
- where: apps/site/Packages/reference/Reference.tsx:32 (loadReference)
- scenario: Open the geom reference in the Vite dev server, edit an exported signature or doc comment, run the documented `npm run build:api`, then leave and reopen the geom reference. The page reuses the first successful promise and still shows the old API, even though the dev middleware serves the rebuilt JSON with `Cache-Control: no-cache`. Reopening should show the rebuilt API.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: function
- cause: successful promise cached for the lifetime of the app
- confidence: sure

## The site renders package-relative README links against the site URL
- where: apps/site/Packages/Overview.tsx:42 (Overview)
- scenario: Open the core overview and follow its `@weasel-js/export` link under the export documentation. The README's `../export/README.md` is valid when viewed in the repository, but the generated HTML keeps the relative URL and the browser requests `/export/README.md` from the site's host instead of opening the linked README.
- evidence: read
- severity: medium
- fix: scripts/vite-package-docs.ts, scripts/lib/markdownBlocks.ts
- size: function
- cause: README links lose their source directory when embedded
- confidence: sure

## Reference parameter details drop the rest marker shown in the declaration
- where: apps/site/Packages/reference/Callable.tsx:14 (CallDetails)
- scenario: Open the geom booleans reference for `pathUnion`. Its declaration shows `...paths: Path[]`, while the parameter details show `paths Path[]` in the same form used for an ordinary array argument. The detail should retain the rest marker so it conveys that callers pass paths as separate arguments.
- evidence: read
- severity: low
- fix: apps/shared/reference.ts, scripts/lib/reference/members.ts
- size: design
- cause: parameter detail data drops the rest flag
- confidence: sure

## Files read

apps/site/Packages/Guides.tsx
apps/site/Packages/Loading.tsx
apps/site/Packages/Overview.tsx
apps/site/Packages/PackageDemos.tsx
apps/site/Packages/Packages.module.css
apps/site/Packages/Packages.tsx
apps/site/Packages/catalog.ts
apps/site/Packages/reference/Callable.tsx
apps/site/Packages/reference/ClassPage.tsx
apps/site/Packages/reference/CodeLine.tsx
apps/site/Packages/reference/FunctionPage.tsx
apps/site/Packages/reference/Members.tsx
apps/site/Packages/reference/ModuleIndex.tsx
apps/site/Packages/reference/Reference.module.css
apps/site/Packages/reference/Reference.tsx
apps/site/Packages/reference/ReferenceView.tsx
apps/site/Packages/reference/TypePage.tsx
apps/site/Packages/useLoaded.ts

<!-- done: 3 findings, files read: 18 -->
