## The development site keeps serving the first API reference it loaded after a rebuild
- where: apps/site/Packages/reference/Reference.tsx:31 (loadReference)
- scenario: Open geom's reference on the Vite dev server, edit a geom doc comment, run npm run build:api, then switch to Overview and back to Reference. The page shows the old comment because it reuses the first successful promise without fetching the regenerated file. The dev middleware sends Cache-Control: no-cache specifically so readers can see the rebuild.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: function
- cause: successful responses cached for the lifetime of the app
- confidence: sure

## An older generated reference crashes the package page
- where: apps/site/Packages/reference/Reference.tsx:17 (requireReference)
- scenario: Build the API reference before 0ca07c7eb5, then update the checkout and start Vite without rebuilding the reference. The existing geom JSON has groups with names arrays. Validation accepts it because groups is an array, then ModuleIndex calls group.exports.map on undefined. The loader should reject an incompatible artifact and show a load or rebuild message.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: function
- cause: validation stops at the outer array
- confidence: sure

## Guides with spaces in their filenames generate links that report the guide missing
- where: apps/site/Packages/Guides.tsx:28 (Guides)
- scenario: Follow CONTRIBUTING.md to add a guide named keyboard shortcuts.md in a package with other guides. The generator uses keyboard shortcuts as the slug. Clicking the generated link puts keyboard%20shortcuts in location.hash. The router leaves the escape in route.rest and Guides compares it to the literal slug, so the page says the guide is missing. The generated link should reopen the guide.
- evidence: read
- severity: low
- fix: apps/shared/packageRoutes.ts, apps/site/Packages/Guides.tsx
- size: function
- cause: guide slugs are compared against URL-encoded fragments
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
