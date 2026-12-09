## A box that only touches a page's edge from outside counts as on that page, so with the pasteboard on it is put on the page and clipped to nothing
- where: packages/core/src/core/pages/pages.ts:107 (overlap), used by pageOfBounds:121 and pageForBounds (pagePlacement.ts:186)
- scenario: pasteboard on, page `a` spans x 0..100. A rect at x 100..120 (snapped flush against the page's right edge, from outside) is placed with `placeOnPages`/`addOnPages` or grouped (`groupingSite`). `overlap` returns `[0, h]` (w = 0 is not `< 0`), so `pageOfBounds` returns page `a`, the rect moves under page `a`'s node, and `pageClip` cuts it to its zero-area overlap: the object disappears. It should stay on the pasteboard (no overlap of positive extent in the axis it lies beside). `pageAt`'s "a point on an edge is on the page" rule is right for points and zero-area boxes, but a box with width and height overlapping in only one dimension's boundary shares no area or length with the page.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pages.ts
- size: line
- cause: closed-interval touch test applied to boxes with extent
- confidence: likely

## setPages and the page edits accept a NaN or negative page size, writing NaN poses to that page and every page after it
- where: packages/core/src/core/pages/pageEdits.ts:177 (resizePage), :78 (setPages)
- scenario: a size field bound to `resizePage(scene, id, { width: parseFloat(input), height })` with the field cleared gives `width: NaN`. Nothing checks it: `pagePoses`/`layoutPages` accumulate `along += NaN + gap`, so the resized page and every following page get NaN `x`, the run's `runPose` width goes NaN, and the pages vanish from rendering and hit tests (every `overlap` comparison is false). The same document loaded through `adoptLegacyPages` would have been refused by `pagesDocFault`, which requires a finite size `>= 0`; the edit path answers the same question the other way. Expected: throw (as `heldIndex` does for a NaN index) before opening the batch.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageEdits.ts, packages/core/src/core/pages/pageNodes.ts
- size: function
- cause: page validity checked only on the legacy load path
- confidence: likely

## pagesDocFault accepts a page whose name is not a string or whose meta is not an object
- where: packages/core/src/core/pages/pageNodes.ts:48 (pagesDocFault)
- scenario: a saved `core:pages` value with `{ id: 'p', width: 10, height: 10, name: 3, meta: 'x' }` passes the check, `adoptLegacyPages` stores `name: 3` and `meta: 'x'` on the page node, and `pageName` then returns the number 3 where callers expect a string; code reading `page.meta['diagram:graph']` reads off a string. The check claims to vet the value "before it is read" but skips the two optional fields.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageNodes.ts
- size: line
- cause: optional fields not validated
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
