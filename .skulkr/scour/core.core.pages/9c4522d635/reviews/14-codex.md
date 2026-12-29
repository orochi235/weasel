## Initial pages do not handle page ids already used by initial content
- where: packages/core/src/core/pages/pageNodes.ts:295 (initialPageSpecs)
- scenario: Create a scene with a page named by id `page-1` and an initial content node whose persistent node id is also `page-1`. The generated page and the content are both passed to initialization under the same node id. The page should get a separate node id while keeping its logical id, as it does when converting an existing scene.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: initial ids are reserved for the run but ignored when assigning page node ids
- confidence: sure

## A page that extends before the run origin falls outside the run's fit box
- where: packages/core/src/core/pages/pageNodes.ts:169 (runPose)
- scenario: Create a row with a 50-unit first page, a 200-unit second page and a gap of -80 to overlap the sheets. The second page starts at x=-30, but the run's box starts at x=0. A document fit that uses the run's own box can crop the first 30 units of the second page. The run's fit bounds should cover the full page union.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: bounds track far edges only and share the layout origin
- confidence: sure

## PageRunInfo accepts an origin the layout ignores and the document reader can report
- where: packages/core/src/core/pages/pageNodes.ts:29 (PageRunInfo)
- scenario: With the run at (0, 0), call `scene.setPageRun(run, { origin: { x: 120, y: 80 } })`. The call typechecks and `pagesOf(scene).layout.origin` reports (120, 80), but `placedPagesOf` still starts the row at (0, 0). Feeding that document back into `setPages` moves the run. The declared field should reject an origin, which belongs to the run pose.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: design
- cause: the stored run type inherits the full document layout options
- confidence: sure

## A nested follower can miss an indirect page change
- where: packages/core/src/core/pages/pagePlacement.ts:150 (rehomedFollowers)
- scenario: On page A, a group G contains a label that follows a wire outside G. The wire follows a mark on A. In one landing plan, move the mark to B and move G within A. The wire is scheduled to move to B and followerLandings resolves the label to B as well. The label is then skipped because pageAfter still sees the wire on A. The label should leave G and follow the wire to B.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the same-page shortcut compares dependency pages before planned follower moves
- confidence: sure

## A follower of a moved follower's child can stay on the wrong page
- where: packages/core/src/core/pages/placeOnPages.ts:135 (followerMoves)
- scenario: With the pasteboard on, a mark is off-page, a group that follows it lives in the run, and another run-level follower tracks a child of that group. Turn the pasteboard off. Placing the mark brings the group and its child onto a page, but the second follower is excluded from settlement, leaving it in the run. It should follow the child onto the page.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: reachability expands to the follower id but omits its subtree
- confidence: sure

## Follower settlement can carry a nested follower away from its correct page
- where: packages/core/src/core/pages/placeOnPages.ts:142 (followerMoves)
- scenario: Import a group onto page A with a nested follower group and a label inside that follower group. The follower group tracks a mark imported onto B, while the label tracks a different mark imported onto A. Settlement schedules the follower group for B but skips the label because the label is currently on A. Moving the follower group then takes the label to B. The label should stay on A.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the no-move check ignores scheduled moves of ancestors
- confidence: sure

## Legacy page validation admits metadata that the scene loader rejects
- where: packages/core/src/core/pages/pageNodes.ts:67 (pagesFault)
- scenario: Open a legacy document with a page whose `meta` is the JSON array `[]`. The legacy validator accepts it, adoption puts the array on the page node and removes the old document value, but the node snapshot validator rejects array metadata when opening the converted scene. Adoption should reject the invalid metadata before converting the document.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: legacy validation tests typeof object instead of plain object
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

<!-- done: 7 findings, files read: 12 -->
