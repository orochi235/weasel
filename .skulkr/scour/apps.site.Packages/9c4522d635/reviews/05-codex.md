## Long import specifiers overflow the Overview facts on narrow screens
- where: apps/site/Packages/Packages.module.css:163 (.inlineList code)
- scenario: Open the UI package Overview in a phone-width viewport. A specifier such as `@weasel-js/ui/components/Badge/geometry` can exceed the space left beside the max-content “Import from” label. The flex list wraps between items, but the code has no emergency break within a specifier, so the entry can protrude past the page instead of wrapping inside its column.
- evidence: read
- severity: medium
- fix: apps/site/Packages/Packages.module.css
- size: line
- cause: no wrapping rule for long inline code
- confidence: likely

## Malformed reference payloads can pass validation and crash rendering
- where: apps/site/Packages/reference/Reference.tsx:16 (requireReference)
- scenario: Serve a generated reference artifact with a module whose `groups` and `symbols` are arrays but whose `doc` field is absent, such as an incompatible cached artifact. The fetch resolves successfully and the module index sends undefined to Prose, which calls `blocks.map` and throws. The reference should show its load failure message.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: function
- cause: only the outer shape is validated
- confidence: sure

## Reference artifacts for the wrong package are rendered under the requested package
- where: apps/site/Packages/reference/Reference.tsx:16 (requireReference)
- scenario: If deployment serves the valid geometry JSON at the core reference URL, the Core page shows geometry declarations and generates geometry links. The request's package name is only used in the error string, so the successful fetch is also cached under Core. A mismatched artifact should fail to load.
- evidence: read
- severity: low
- fix: apps/site/Packages/reference/Reference.tsx
- size: line
- cause: artifact package identity is unchecked
- confidence: sure

## Guide links cannot open a guide whose filename contains a space or non-ASCII text
- where: apps/site/Packages/Guides.tsx:28 (Guides), apps/site/Packages/Guides.tsx:13 (Guides)
- scenario: Add a second guide named `2-Getting started.md` using CONTRIBUTING.md's procedure. The docs plugin catalogs the slug as `Getting started`, but following the generated link gives the router `Getting%20started` from the browser hash. Guides compares that string to the unencoded slug and shows the missing-guide message instead of the guide.
- evidence: read
- severity: medium
- fix: apps/shared/packageRoutes.ts, apps/site/Packages/Guides.tsx
- size: function
- cause: literal guide slugs are compared with serialized URL fragments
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
