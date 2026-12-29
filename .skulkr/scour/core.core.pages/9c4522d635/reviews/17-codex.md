## A collapsed viewport still reports a page in view
- where: packages/core/src/core/pages/fitViewToPage.ts:27 (pageInView)
- scenario: While a canvas is collapsed to 0 × 0, its view origin lies inside page A. The helper returns A because the bounds helper treats the viewport as a point. A viewport with no area shows no page.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: viewport area is unchecked before using point and line overlap semantics
- confidence: sure

## Initial page structure can reject an initial child on a locked lower layer
- where: packages/core/src/core/pages/pageNodes.ts:304 (initialPageSpecs)
- scenario: Construct a scene with a locked bottom paper layer, an unlocked ink layer above it, and an initial node on paper explicitly parented to the page. Construction lifts locks for initial content, but the page defaults to ink and the child fails the layer-floor check. The documented initial-parent workflow should default the page to a layer that can hold that child, as the runtime default accounts for the content's layer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: function
- cause: initial page layer selection has ids but no initial content layer information
- confidence: sure

## A page run accepts an origin field that does not move it
- where: packages/core/src/core/pages/pageNodes.ts:29 (PageRunInfo)
- scenario: A caller passes `{ origin: { x: 200, y: 100 } }` to the public `scene.setPageRun` API. It typechecks and stores the field, while the layout continues using the run pose's corner. The documented PageRunInfo shape excludes origin, and callers should get a type error for that field. At a zero run pose, pagesOf also reads the ignored origin back, so writing its result with setPages can move pages that had stayed put.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/placeOnPages.ts, packages/core/src/core/scene/snapshotShape.ts
- size: design
- cause: PageRunInfo inherits the layout-only origin
- confidence: sure

## A minted page node can take the requested id of a later page
- where: packages/core/src/core/pages/pageNodes.ts:285 (pageRunSpecs)
- scenario: Use the sequential custom generator pattern from scene.nodes.test.ts, emitting g0 then g1. With an existing node named cover, create pages cover and g1 in that order. The run takes g0, cover takes g1, and page g1 gets another node id despite its requested id being free at the start. Subsequent initial content or caller code using the expected page node id g1 instead finds cover. Reserve all requested page ids when minting substitutes.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageEdits.ts
- size: function
- cause: substitute page ids are minted without reserving later page ids
- confidence: sure

## Reordering two unlocked pages also attempts to reorder an unchanged locked page
- where: packages/core/src/core/pages/pageEdits.ts:64 (orderPages)
- scenario: Put three equal-size pages A, B, C in a run, lock B itself, and call setPages with the order C, B, A. B's sibling index and pose should stay the same. The first pass nevertheless calls scene.reorder on B, which checks the lock before checking for a no-op, so the batch throws and neither unlocked page moves.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: staging reorders touch every page whenever any page changes order
- confidence: sure

## Setting sizes and layout together can fail on a page whose final pose is unchanged
- where: packages/core/src/core/pages/pageEdits.ts:109 (setPages)
- scenario: A is 100 units wide and B sits at x=140 with the default gap of 40. Lock B, then call setPages with A widened to 110 and the gap reduced to 30. B should stay at x=140. The wrapped setPageRun immediately lays out the old sizes using the new gap and tries to move B to x=130. The lock makes that intermediate write throw before the final layout is calculated.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/placeOnPages.ts
- size: function
- cause: the composite edit invokes immediate reflow against intermediate page sizes
- confidence: sure

## Settling a follower group overlooks followers of its descendants
- where: packages/core/src/core/pages/placeOnPages.ts:135 (followerMoves)
- scenario: On the pasteboard, put a source S outside every page. A follower group F that depends on S lives under the run, with a mark N inside it. A second follower H depends on N and also lives under the run. Close the pasteboard with one page available. S moves onto the page and F follows, taking N onto the page. H stays in the run because the reachability loop adds F but never N. After the move, H's only source is on the page, so H should be there too.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the reachability set omits descendants of newly discovered followers
- confidence: sure

## A same-page group landing can leave a nested follower on the wrong page
- where: packages/core/src/core/pages/pagePlacement.ts:150 (rehomedFollowers)
- scenario: On page A, group G contains follower H, which follows C. C sits outside G on A and follows S. A batch of landings reparents G to another container on A and moves S to page B. The follower resolver assigns both C and H to B, but the same-page exemption checks C against the landed roots alone and still sees C on A. The plan moves C and leaves H on A.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the same-page exemption ignores the resolved landings of follower dependencies
- confidence: sure

## The run's bounds omit pages extending before its origin
- where: packages/core/src/core/pages/pageNodes.ts:172 (runPose)
- scenario: Lay out a 20-unit-wide page followed by a 100-unit-wide page with a gap of -30. The second page starts at x=-10 and ends at x=90. The run reports x=0 and width=90, omitting the leftmost 10 units and understating the full extent of its pages. The accepted layout needs bounds that cover its pages while preserving the layout origin.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageRunLayout.ts
- size: design
- cause: run sizing measures only right and bottom extents from the layout origin
- confidence: sure

## Page placement writes a follower's derived position into its authored offset
- where: packages/core/src/core/pages/placeOnPages.ts:230 (moveIn)
- scenario: Add a source at x=20 and a follower with authored x=5 to a page at the world origin. Use the additive derivePose pattern from nodeAsShown.test.ts, where the derived x is its authored x plus the source's x, with no extra gap. During placement, moveIn captures the derived x=25 and writes it as the follower's authored x. The follower now draws at x=45 instead of x=25, even though neither node needed a world-space shift.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparenting treats resolved geometry as the authored input to derivation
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

<!-- done: 10 findings, files read: 12 -->
