## Initial pages collide with explicitly identified content
- where: packages/core/src/core/pages/pageNodes.ts:304 (initialPageSpecs)
- scenario: Construct a scene with a page named `page-1` and an initial root mark whose existing node ID is `page-1`. The constructor receives the mark's ID and reserves it for the run, yet still gives the page node that ID. The subsequent mark add throws an ID collision. Creating the same pages on a scene that already holds the mark assigns the page node a separate ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial content IDs are reserved only for the run
- confidence: sure

## The page-run field accepts an origin that a later edit can unexpectedly apply
- where: packages/core/src/core/pages/pageNodes.ts:29 (PageRunInfo)
- scenario: With a run at (0, 0), call `scene.setPageRun(run, { origin: { x: 80, y: 40 } })`. This typechecks and stores `origin`, but leaves the run in place. Now `pagesOf` reports that origin from the stored field, and `renamePage` reads it back through `setPages`, moving the entire run and its contents. The documented field excludes `origin` and the run's pose owns it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/placeOnPages.ts, packages/core/src/core/scene/declaredFieldSetters.ts
- size: design
- cause: run metadata accepts the layout origin
- confidence: sure

## A nested follower can stay on the old page when its immediate source is rehomed
- where: packages/core/src/core/pages/pagePlacement.ts:150 (rehomedFollowers)
- scenario: On page A, group G contains a tag following connector C, which sits outside G on A and follows mark X on A. A landing plan keeps G on A and sends X to B. The resolver correctly gives both C and the tag page B, but the exception for a group that stays on the same page checks C against its current ancestry. It sees A before and after, so only C is moved and the tag stays behind on A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency change detection ignores predicted follower landings
- confidence: sure

## Placing roots misses followers of descendants carried by a rehomed follower
- where: packages/core/src/core/pages/placeOnPages.ts:135 (followerMoves)
- scenario: With the pasteboard on, mark X is outside the sheets. Follower group G is in the run, follows X, and contains mark Y. A tag in the run follows Y. Turning the pasteboard off moves X onto a page and discovers G through X. The reachability set adds G but omits Y, so the tag stays in the run even after G carries Y onto the page. The tag should follow Y onto that page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: follower discovery does not include the reached follower's subtree
- confidence: sure

## Page edits write local page coordinates into scenes that store world coordinates
- where: packages/core/src/core/pages/pageNodes.ts:179 (pagePoses)
- scenario: Use a scene with rectangular poses and the documented identity composition. In an Open batch, create a page run at `origin: { x: 200, y: 0 }` and call `addOnPages` with a mark at x=210. Before the layout pass, the page is stored at x=0 and identity composition keeps it there. Placement measures the mark against the wrong page rectangle and can shift it even though its original position is inside the requested page. The same local-coordinate assumption is used when writing places for an existing run.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pageRunLayout.ts
- size: design
- cause: page placement assumes a translating parent frame
- confidence: sure

## A rehomed follower group can carry a nested follower away from its sources
- where: packages/core/src/core/pages/pagePlacement.ts:151 (rehomedFollowers)
- scenario: On page A, a follower group G follows X and contains a tag that follows Y, also on A. Move X to B while Y stays. The resolver correctly sends G to B and gives the tag A, but the tag is outside the explicitly landed subtrees and its desired page equals its old page, so it gets no move. Moving G then carries the tag to B. The tag needs to be left on A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final membership comparison ignores a rehomed ancestor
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
