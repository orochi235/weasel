## Rehoming skips a nested follower when its source changes page indirectly
- where: packages/core/src/core/pages/pagePlacement.ts:150 (rehomedFollowers)
- scenario: A group on page A contains a label that follows a connector elsewhere on A. Move the group within A while moving the connector's endpoints to B in the same selection. The planner resolves both connector and label to B. It schedules the connector but leaves the label on A because the connector is absent from the direct landings map and the exemption reads its old page.
- evidence: read
- severity: medium
- size: function
- cause: same-page exemption ignores resolved follower homes
- confidence: sure

## Page placement misses run followers of descendants carried by another follower
- where: packages/core/src/core/pages/placeOnPages.ts:135 (followerMoves)
- scenario: With the pasteboard open, a run-level annotation group follows a mark on the pasteboard, and a second run-level annotation follows a child of that group. Close the pasteboard so the mark lands on A. The first group and its child go to A, but the second annotation stays in the run. The reachability pass adds the first group's ID without adding its descendants, so the second annotation is never evaluated.
- evidence: read
- severity: medium
- size: function
- cause: indirect reachability follows only exact dependency IDs
- confidence: sure

## An overlapping page run cannot frame a page that starts before its origin
- where: packages/core/src/core/pages/pageNodes.ts:169 (runPose)
- scenario: Lay out a 50-unit-wide cover and a 100-unit-wide second page in a row with a gap of -60. The second page spans x=-10 through x=90, but the run's box starts at x=0 and ends at x=90, so the run box used to frame the document omits the left 10 units. The layout accepts a negative gap and the documented fit uses the run's box to frame every page.
- evidence: read
- severity: low
- fix: packages/core/src/core/pages/pageRunLayout.ts, packages/core/src/core/pages/pageEdits.ts
- size: design
- cause: run bounds count only maximum edges
- confidence: sure

## Legacy adoption accepts array metadata that the resulting scene cannot reload
- where: packages/core/src/core/pages/pageNodes.ts:67 (pagesFault)
- scenario: A saved legacy document has a page with `"meta":[]`. Adoption considers it valid, copies it into the page node and clears the old document value. The next snapshot has array page metadata, which `snapshotShape.ts` rejects on reopen. Adoption should reject the incompatible value before conversion or produce metadata the snapshot reader accepts.
- evidence: read
- severity: low
- size: line
- cause: legacy validator accepts any non-null object
- confidence: sure

## Page-run creation bypasses validation of the supplied layout origin
- where: packages/core/src/core/pages/pageNodes.ts:170 (runPose)
- scenario: A caller passes a DOMPoint as the layout origin, which satisfies the declared point type. Passing it to `layoutPages` or `replacePages` throws because the origin must be a plain object, while `createPageRun`, initial pages and `setPages` accept the exact same layout. Both internal placement calls replace the origin before validating it.
- evidence: read
- severity: low
- size: design
- cause: layout origin is normalized before the shared validation
- confidence: sure

## Grouping pasteboard roots skips the page their combined bounds overlap
- where: packages/core/src/core/pages/pagePlacement.ts:277 (groupingSite)
- scenario: With the pasteboard on, put one root immediately left of a page and another immediately right at the same height. Both correctly sit at the top of the tree. Group them and their combined bounds overlap the page, but the all-roots shortcut keeps the group on the pasteboard. The documented grouping rule uses the combined bounds when there is no shared ancestor.
- evidence: read
- severity: low
- size: line
- cause: top-level membership bypasses bounds-based placement
- confidence: sure

## Copying a page run's layout can also copy its pasteboard setting
- where: packages/core/src/core/pages/pageNodes.ts:202 (runInfo)
- scenario: Copy the layout of a scene with `pasteboard: true` by supplying its `PageRunInfo` as `next.layout` to `setPages` on a scene with the default pasteboard setting. This typechecks because `PageRunInfo` extends the layout type. The destination's pasteboard turns on, although `setPages` promises to preserve it. With an explicitly stored `false`, the same edit preserves it.
- evidence: read
- severity: low
- size: function
- cause: layout spread includes the run-only setting when no explicit override is stored
- confidence: sure

## A locked page blocks reordering two unrelated unlocked pages

- where: packages/core/src/core/pages/pageEdits.ts:64 (orderPages)
- scenario: In a three-page run, lock page A and move page C from slot 2 to slot 1. The desired order is A, C, B, so A keeps its slot and pose. The staging loop first tries to send A to the end, and the scene lock guard throws before C can move.
- evidence: read
- severity: medium
- size: function
- cause: reordering stages every page, including pages that keep their slots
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

<!-- done: 8 findings, files read: 12 -->
