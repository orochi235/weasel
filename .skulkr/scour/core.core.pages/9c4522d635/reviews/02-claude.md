# Findings: core.core.pages

## A box that only touches a page's outside edge counts as on that page, so with the pasteboard on it lands on the page and is clipped out of sight
- where: packages/core/src/core/pages/pages.ts:107 (overlap / pageOfBounds)
- scenario: Take a paged scene with the pasteboard on, and page `a` at x 0..100. A 20×10 rect sits on the pasteboard at x = 100, flush against the page's right edge, which is what snapping to the page edge produces. `overlap` computes w = min(100, 120) − max(0, 100) = 0. Since `w < 0` is false, it returns `[0, h]` instead of `null`, and `pageOfBounds` returns page `a`. `pageForBounds` (the pasteboard-on branch) then gives page `a`, so `placeOnPages` (`destinations`), `groupingSite` and anything else that routes through `pageForBounds` reparent the rect under page `a` with `shift` STILL. `pageClip` then cuts it at the page's edge, and the object vanishes entirely. It should stay on the pasteboard. Its overlap with the page has zero area along an axis where the box itself has extent, so it is not on the page. The zero-length allowance should apply only on an axis where the box itself has no extent (a point, or a straight line).
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pages.ts
- size: line
- cause: touching treated as overlapping
- confidence: sure

## `pagesDocFault` accepts a saved page whose `name` is not a string or whose `meta` is not an object, and accepts duplicate ids
- where: packages/core/src/core/pages/pageNodes.ts:52 (pagesDocFault)
- scenario: A saved `core:pages` value has `{ id: 'p1', width: 100, height: 100, name: 7 }`. `adoptLegacyPages` passes the check, and `pageInfo` stores `name: 7` on the page node. `pageName` then returns the number `7` where the type promises a string, so a caller that does string work on it (`.trim()`, `.localeCompare`) throws. A `meta` of `"x"` is stored as is and read by packages that index it by owner key. With two pages sharing an id, the throw comes from `setPages` ("setPages: page id … appears twice") rather than the `adoptLegacyPages: the scene's core:pages value …` fault the function documents. The check should reject a non-string `name`, a non-object `meta` and duplicate ids.
- evidence: read
- severity: low
- size: function
- cause: validator checks id/size only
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

<!-- done: 2 findings, files read: 11 -->
