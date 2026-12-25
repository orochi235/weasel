## The core overview sends readers to a nonexistent site path for the export README
- where: apps/site/Packages/Overview.tsx:41 (Overview)
- scenario: Open the core overview and follow its `@weasel-js/export` README link. The rendered href is `../export/README.md`, which resolves relative to the site document and leaves the package page for a path the site does not serve. The link should reach the export README.
- evidence: read
- severity: medium
- fix: scripts/vite-package-docs.ts, packages/core/README.md
- size: line
- cause: source-relative README link rendered in a hash-routed document
- confidence: sure

## The labkit overview's Auto link leaves the overview
- where: apps/site/Packages/Overview.tsx:42 (Overview)
- scenario: Open `#pkg/labkit` and click the README's `auto` link at packages/labkit/README.md:226. Its `#auto` replaces the package route, and the shell falls back to the front page. It should take the reader to the Auto section at line 250.
- evidence: read
- severity: medium
- fix: apps/site/WeaselDemos.tsx, scripts/vite-package-docs.ts, scripts/lib/markdownBlocks.ts
- size: design
- cause: Markdown section fragments share the app's routing hash
- confidence: sure

## Reopening a reference after rebuilding it still shows the old API
- where: apps/site/Packages/reference/Reference.tsx:42 (loadReference)
- scenario: In the dev site, open a built reference, change a doc comment, run `npm run build:api`, and leave and reopen that reference. The dev middleware serves the new JSON with revalidation enabled, but the loader reuses the first successful promise for the lifetime of the tab. Reopening should load the rebuilt reference.
- evidence: read
- severity: medium
- size: function
- cause: successful in-memory fetch cache bypasses revalidation
- confidence: sure

## Long import specifiers overflow narrow package pages
- where: apps/site/Packages/Packages.module.css:163 (.inlineList code)
- scenario: Open the UI package overview at 320 CSS pixels wide. After the main pane padding and the “Import from” column, the value column cannot fit the unbroken `@weasel-js/ui/components/Badge/geometry` specifier. Flex wrapping moves the item to its own row but cannot wrap the specifier, so it extends beyond the available width. The same specifier can overflow the reference entry list. Both lists should wrap it within the pane.
- evidence: read
- severity: low
- fix: apps/site/Packages/reference/Reference.module.css
- size: line
- cause: entry labels have no wrapping for long code tokens
- confidence: likely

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

<!-- done: 4 findings, files read: 18 -->
