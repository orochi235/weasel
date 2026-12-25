## Rebuilding the reference leaves previously viewed packages stale until a full reload
- where: apps/site/Packages/reference/Reference.tsx:31 (loadReference)
- scenario: On the development server, open geom's built reference, edit an export comment, then run the documented npm run build:api command again. Navigate to Overview and back to Reference. The module-level map returns the first successful response, so the page still shows the old comment even though the dev middleware serves the new JSON. Reopening Reference should load the rebuilt data.
- evidence: read
- severity: low
- size: function
- cause: successful fetch cached for the lifetime of the page
- confidence: sure

## Long import specifiers overflow the Overview facts column on phones
- where: apps/site/Packages/Packages.module.css:149 (Overview facts styles)
- scenario: Open the UI package Overview at 320 CSS pixels wide. The grid reserves a column for “Import from” plus a gap, and the remaining column is too narrow for the monospace @weasel-js/ui/components/Badge/geometry link. The flex list wraps between items, but the specifier has no usable break point before the column edge and extends beyond the viewport. The link should wrap within its column.
- evidence: read
- severity: medium
- size: line
- cause: flex items retain their min-content width inside a shrinkable grid column
- confidence: likely

## Loading package documentation gives screen-reader users no status
- where: apps/site/Packages/Loading.tsx:14 (Loading)
- scenario: Open an uncached Reference tab over a slow connection using a screen reader. While the fetch is pending, the panel contains only an empty visual placeholder and provides no text or accessible loading state. The panel should announce that the reference is loading.
- evidence: read
- severity: low
- size: line
- cause: loading state rendered as an empty div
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
