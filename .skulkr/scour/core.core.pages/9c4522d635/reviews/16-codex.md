## Placing a rotated rectangle can clip it out of the only page
- where: packages/core/src/core/pages/placeOnPages.ts:67 (destinations)
- scenario: Add a 40×4 mark at (85, 20), rotated 90° about its center, to a document with one 100×100 page at (0, 0) and the pasteboard off. The default rectangle descriptor returns the pose, so placement sees an overlap from x=85 to x=100 and leaves the mark where it is. Its drawn x range is 103–107, so the page clips it out entirely. Placement should measure the drawn box before shifting it onto the page.
- evidence: read
- severity: medium
- size: function
- cause: Placement uses the unrotated pose box for both overlap and shift.
- confidence: sure

## Placing content leaves followers of a moved follower group's children behind
- where: packages/core/src/core/pages/placeOnPages.ts:135 (followerMoves)
- scenario: With the pasteboard open, let a group under the page run follow a pasteboard mark, and let a label under the run follow an ordinary child of that group. Closing the pasteboard places the mark on a page. The settling pass finds and moves the group, but only adds the group's own ID to the reached set. The label remains under the run even though the child it follows is now on the page.
- evidence: read
- severity: medium
- size: function
- cause: The dependency walk omits descendants of newly reached followers.
- confidence: sure

## A follower can ride its parent to a page its own source never left
- where: packages/core/src/core/pages/pagePlacement.ts:151 (rehomedFollowers)
- scenario: On page A, make group G follow mark X and make a label nested inside G follow a different mark Y. Drag X to page B. The landing plan sends G to B, but the label's computed home equals its current page A, so the planner emits no move for it. The label rides G to B and can be clipped there. It needs to leave G and stay with Y on A.
- evidence: read
- severity: medium
- size: function
- cause: The planned home is compared with the current page instead of the planned parent landing.
- confidence: sure

## Page run settings accept an origin that the run ignores and the document reader can report as real
- where: packages/core/src/core/pages/pageNodes.ts:29 (PageRunInfo)
- scenario: On a run at (0, 0), call `scene.setPageRun(run, { origin: { x: 100, y: 20 } })`. The argument type accepts it and the setter stores it. The pages stay at (0, 0), but `pagesOf(scene)` reports the supplied origin because it spreads the stored settings. Passing that document to `setPages` then moves the run. The origin belongs to the run pose and should be refused by the setting type and kept out of the readback.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/placeOnPages.ts, packages/core/src/core/scene/declaredFieldSetters.ts
- size: design
- cause: PageRunInfo inherits the layout origin despite storing position in the run pose.
- confidence: sure

## Initial page construction picks a layer above content declared on the page
- where: packages/core/src/core/pages/pageNodes.ts:304 (initialPageSpecs)
- scenario: Construct a paged scene with a locked lower layer called `paper`, an unlocked upper layer called `ink`, and an initial mark on `paper` naming page A as its parent. Leave the page layer at its default. The run and page go on `ink`, and construction throws on the child beneath its parent's layer. The default should account for initial children as the page-run layer rule accounts for existing content, and can use locked `paper` for the page structure.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: The initial page layer defaults from the insert layer alone.
- confidence: sure

## An unmeasured or collapsed viewport can report a page in view
- where: packages/core/src/core/pages/fitViewToPage.ts:27 (pageInView)
- scenario: Before the chart guide's canvas is measured, pass its 0×0 viewport with the view origin inside a page. The viewport rectangle is a point, so `pageOfBounds` returns the page as a point hit. The chart guide's export command can then report “The page is hidden” for a visible page. A viewport with zero area shows no page.
- evidence: read
- severity: low
- size: line
- cause: Degenerate viewport bounds are treated as point or line queries.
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
packages/core/src/core/pages/usePlacedPages.ts

<!-- done: 6 findings, files read: 12 -->
