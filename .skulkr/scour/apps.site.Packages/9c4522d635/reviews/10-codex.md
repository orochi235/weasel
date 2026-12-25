## Reopening an API reference after rebuilding still shows the previous build
- where: apps/site/Packages/reference/Reference.tsx:43 (loadReference)
- scenario: In the dev site, open a built reference, edit an export's doc comment, run npm run build:api again, then leave the package and reopen its reference. The module-level map supplies the original resolved promise and skips the request, so the new comment remains invisible until a full page reload despite the dev server serving rebuilt references with Cache-Control: no-cache.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successful fetch cached for the lifetime of the app
- confidence: sure

## Package import links overflow the Overview facts column on phones
- where: apps/site/Packages/Packages.module.css:136 (.facts)
- scenario: Open the UI package Overview at 320px. The fixed label column and gap leave less than the width of the unbroken @weasel-js/ui/components/Badge/geometry link in the value column. The list wraps between items but the link itself spills past the column and makes the page scroll horizontally. The specifier should fit or wrap within the viewport.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: narrow facts grid with no wrapping for long import specifiers
- confidence: likely

## Reference entry navigation overflows on narrow phones
- where: apps/site/Packages/reference/Reference.module.css:18 (.entries)
- scenario: Open the UI package Reference at 320px. The entry selector includes @weasel-js/ui/components/Badge/geometry, whose unbroken tail after the hyphen can exceed the available width at larger supported text sizes. Flex wrapping moves whole entries but does not break that tail, so the navigation extends beyond the viewport. Long specifiers should wrap inside their link.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbreakable entry label in a wrapping flex list
- confidence: likely

## A malformed nested reference can crash the page instead of showing a retry message
- where: apps/site/Packages/reference/Reference.tsx:16 (requireReference)
- scenario: A fetch returns JSON with the expected package and specifier strings and a module with valid name, specifier, empty groups and symbols arrays, but without its doc field. The response passes validation and is cached. Opening that module calls Prose with undefined and throws at blocks.map, so the failed-load status and retry on return never run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shallow validation before caching fetched reference data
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

<!-- done: 4 findings, files read: 18 -->
