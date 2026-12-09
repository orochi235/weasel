## resizePage (and setPages) accept a non-finite or negative page size and write it into the page poses
- where: packages/core/src/core/pages/pageEdits.ts:174 (resizePage)
- scenario: a page-size field cleared or mistyped hands `resizePage(scene, 'a', { width: NaN, height: 50 })` (or `-10`) → the page node gets a NaN/negative width, every later page is laid out at NaN, and `runPose` is NaN; `pagesDocFault` would reject that very doc ("without a finite size") on load, so the edit writes a state the loader calls broken. Should throw, as the other edits do on bad input.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageEdits.ts, packages/core/src/core/pages/pageNodes.ts
- size: function
- cause: no size validation on the edit path (only on legacy load)
- confidence: sure

## Removing the last page leaves a paged scene with no pages, where content with the pasteboard off lands on none
- where: packages/core/src/core/pages/pageEdits.ts:135 (removePage / edit)
- scenario: `removePage` on a scene's only page → `setPages` with `pages: []` keeps the page run, so `isPaged` stays true with zero pages. Pasteboard off, a node added afterward through `addOnPages`/`placeOnPages` gets `pageForBounds` → `pageHolding([])` → `null`, so it is left at the top of the tree, outside any page, which a pasteboard-off scene is meant never to hold; `groupingSite` likewise returns the top of the tree. Either the last page cannot be removed, or removing it should drop the run.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageEdits.ts, packages/core/src/core/pages/placeOnPages.ts
- size: function
- cause: empty page list not treated as "unpaged"
- confidence: likely

## pagesDocFault accepts a saved page whose name or meta has the wrong type
- where: packages/core/src/core/pages/pageNodes.ts:52 (pagesDocFault)
- scenario: a legacy `core:pages` value with `{ id: 'a', width: 10, height: 10, name: 3 }` or `meta: 'x'` passes the check, and `adoptLegacyPages` writes it into the page node; `pageName` then returns a number and a reader spreading `meta` by owner key gets string indices. The check promises a `PagesDoc` and should refuse these.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageNodes.ts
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
