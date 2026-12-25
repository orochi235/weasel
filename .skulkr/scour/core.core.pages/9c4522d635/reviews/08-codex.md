# core.core.pages

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## PAGES-001 — Moving a page changes a connector’s stacking position

**Location** `packages/core/src/core/pages/pageEdits.ts:52`  
**Severity** Medium

**Behavior.** Moving a page past a connector that spans pages can change the connector’s stacking order.

**Evidence.** `orderPages` recalculates the page slots after every `scene.reorder` call. A reorder shifts the intervening siblings. Starting with `[page A, connector, page B]`, moving B before A first produces `[page B, page A, connector]`. The next iteration finds A in the second page slot and leaves it there. The connector has moved from the middle to the end, although `orderPages` promises to keep other children in their slots.

## PAGES-002 — Moving an endpoint across pages pulls its connector out of a group

**Location** `packages/core/src/core/pages/pagePlacement.ts:120`  
**Severity** Medium

**Behavior.** Moving one endpoint of a grouped connector to another page can remove the connector from its group. Subsequent group edits then leave the connector behind.

**Evidence.** The repository’s page taxonomy says a follower nested in a user group stays in that group. `rehomedFollowers` recursively collects followers under the run, including those inside stationary user groups. When one endpoint moves from page A to page B and the other stays on A, the follower resolves to the run. The move action consumes that result as a reparent operation.

## PAGES-003 — Adding the first page to an empty run leaves existing artwork outside it

**Location** `packages/core/src/core/pages/pageEdits.ts:89`  
**Severity** Medium

**Behavior.** A document that first receives an empty page list can keep its artwork outside the pages after a page is added, even with the pasteboard off.

**Evidence.** `setPages(scene, { pages: [] })` creates a run and calls `placeOnPages`. With no page available, ordinary artwork has no destination and stays at the root. A subsequent `addPage` goes through the existing-run branch of `setPages`, which adds the page without placing the remaining roots. Repeating the page update leaves the artwork at the root. Adding the same page directly to the original continuous scene would have placed the artwork.

## PAGES-004 — Equal-area overlap can select the later page

**Location** `packages/core/src/core/pages/pages.ts:116`  
**Severity** Low

**Behavior.** Artwork that overlaps two pages by the same area can be assigned to the later page, changing its page membership and clipping.

**Evidence.** `pageOfBounds` promises the earlier page on an equal overlap and uses overlap length for boxes with no area. Its comparator uses the sum of overlap width and height for every equal-area tie. If a box overlaps the first page by `10 × 10` and the second by `5 × 20`, both areas are 100, but the second page wins with a span of 25 versus 20. `pageForBounds` uses this result for placement.

## Files read

- `packages/core/src/core/pages/pageEdits.ts`
- `packages/core/src/core/pages/pageNodes.ts`
- `packages/core/src/core/pages/pagesLayer.ts`
- `packages/core/src/core/pages/pageRunLayout.ts`
- `packages/core/src/core/pages/legacyPages.ts`
- `packages/core/src/core/pages/pageClip.ts`
- `packages/core/src/core/pages/pagedFixture.ts`
- `packages/core/src/core/pages/pagePlacement.ts`
- `packages/core/src/core/pages/pages.ts`
- `packages/core/src/core/pages/fitViewToPage.ts`
- `packages/core/src/core/pages/placeOnPages.ts`

<!-- done: 4 findings, files read: 11 -->
