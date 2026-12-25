## The reference loader accepts a different package's reference
- where: apps/site/Packages/reference/Reference.tsx:16 (requireReference)
- scenario: A deployment serves the generated geom JSON at reference/core.json. Opening Core's Reference tab shows Geom's API under Core's heading and builds links to Geom. The loader should reject the mismatched package and show the load error.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: line
- cause: package identity is checked only for its type
- confidence: sure

## An incompatible reference payload can crash rendering after a successful load
- where: apps/site/Packages/reference/Reference.tsx:16 (requireReference)
- scenario: When a deployed reference file is missing a root module's doc array but still contains its name, specifier, groups, and symbols, the loader caches it as a success. Opening the Reference tab passes undefined to Prose, which throws on blocks.map. The loader should reject the incompatible artifact and let Loading display its failure message.
- evidence: read
- severity: medium
- fix: apps/site/Packages/reference/Reference.tsx
- size: function
- cause: module validation omits required rendering fields
- confidence: sure

## Long import specifiers overflow the overview facts on narrow screens
- where: apps/site/Packages/Packages.module.css:136 (overview facts grid)
- scenario: Open the UI package overview at a 320px viewport. The fixed label column and gap leave a narrow value column, while a specifier such as @weasel-js/ui/components/Badge/geometry has no emergency wrap rule. The flex list wraps between entries, but a long entry can extend beyond the page. The specifier should remain readable within the viewport.
- evidence: read
- severity: low
- fix: apps/site/Packages/Packages.module.css
- size: line
- cause: unbreakable specifiers in a constrained grid track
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

<!-- done: 3 findings, files read: 18 -->
