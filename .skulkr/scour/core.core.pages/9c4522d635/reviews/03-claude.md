# Findings: core.core.pages

## Page edits accept non-finite or negative page sizes; only the legacy load path checks them
- where: packages/core/src/core/pages/pageEdits.ts:167 (resizePage), packages/core/src/core/pages/pageEdits.ts:80 (setPages)
- scenario: `resizePage(scene, 'a', { width: NaN, height: 50 })` (a size field cleared to empty and parsed with `Number`/`parseFloat`), or `setPages`/`addPage` with a page of `width: -10`. `pagesDocFault` would reject these, but it runs only in `adoptLegacyPages`; `setPages` checks only distinct ids, and `layoutPages` validates the layout options, not page sizes. The NaN goes into the page node's pose, into `runPose` (`maxOf` → NaN run size), and into every later page's `x` (`along += NaN`), so every page after it loses its place and the run's pose is NaN. Should throw as `pagesDocFault` does ("without a finite size"), before any write.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pageEdits.ts, packages/core/src/core/pages/pageNodes.ts
- size: function
- cause: size validation lives only on the legacy load path
- confidence: likely

## Removing the last page leaves a paged scene with no pages, and later pages never collect top-level content
- where: packages/core/src/core/pages/pageEdits.ts:124 (edit), packages/core/src/core/pages/pageEdits.ts:89 (setPages)
- scenario: with the pasteboard off, `removePage` on the only page: `edit` skips only when `doc === null`, so `setPages(scene, { pages: [] })` keeps the page run with no pages. The scene stays paged (`isPaged` true). Anything inserted next has no page: `pageForPoint` → `pageHolding([])` → `null`, so it lands at the top of the tree even though the pasteboard is off. A later `addPage` takes the existing-run branch of `setPages`, which never calls `placeOnPages`, so that content stays off every page with the pasteboard off. The first-run branch does place content. One of two things should happen: the run is removed with its last page (the scene goes back to unpaged), or the existing-run branch places top-level roots when the pasteboard is off.
- evidence: read
- severity: low
- size: function
- cause: existing-run branch skips placeOnPages
- confidence: likely

## pagesDocFault accepts a saved page whose name is not a string or whose meta is not an object
- where: packages/core/src/core/pages/pageNodes.ts:46 (pagesDocFault)
- scenario: a legacy file whose `core:pages` holds `{ id: 'a', width: 10, height: 10, name: 5 }` passes the check. `adoptLegacyPages` stores `name: 5` on the page node, and `pageName` returns the number 5 where callers expect a string label. `meta: "x"` is stored as a string where `Page.meta` promises a record keyed by owner. The doc comment says the check runs "before it is read", but it covers only id and size.
- evidence: read
- severity: low
- size: line
- cause: incomplete shape check
- confidence: sure

## Files read
packages/core/src/core/pages/fitViewToPage.ts
packages/core/src/core/pages/legacyPages.ts
packages/core/src/core/pages/pageClip.ts
packages/core/src/core/pages/pageEdits.ts
packages/core/src/core/pages/pageNodes.ts
packages/core/src/core/pages/pagePlacement.ts
packages/core/src/core/pages/pageRunLayout.ts
packages/core/src/core/pages/pagedFixture.ts
packages/core/src/core/pages/pages.ts
packages/core/src/core/pages/pagesLayer.ts
packages/core/src/core/pages/placeOnPages.ts

<!-- done: 3 findings, files read: 11 -->
