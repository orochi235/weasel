## Cell snapping throws when metadata carries a null cell rectangle
- where: packages/guides/src/layout/snaps.ts:73 (isCellMeta)
- scenario: A custom target supplies `meta: { cellRect: null }` to mark that it has no cell and has no matching `hitBounds`. The predicate accepts null as an object, so the next line that uses the predicate calls the rectangle test with null and throws instead of falling back to nearest-origin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: type guard accepts null
- confidence: sure

## Nearest-within snapping uses two different tolerances after an options update
- where: packages/guides/src/layout/snaps.ts:37 (nearestWithin)
- scenario: Construct the snap with tolerance 5, then update the same options object to tolerance 10. A target 8 units away is rejected because distance uses the original squared tolerance, while the validity check reads the updated value. Conversely, starting with -5 and updating to 1 unexpectedly admits a target 4 units away. Both checks should use the same tolerance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed captured and live option reads
- confidence: sure

## Quadtree offers the root cell to a child larger than the container
- where: packages/guides/src/layout/strategies/quadtree.ts:155 (depthOf)
- scenario: In an empty 100 × 100 container, drag or insert a 120 × 40 rectangle. The size check only guards descent, so depth zero is returned and both the drop-target path and edit-arrival path accept the root. The rectangle is centered at x = -10 in a container starting at zero, even though no cell fits it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root fit never checked
- confidence: sure

## Greedy placement rejects a batch that fits on the shelves
- where: packages/guides/src/layout/strategies/sequence.ts:187 (arrive)
- scenario: In a 100 × 100 reject-mode pack with no gap, the first shelf holds a 60 × 60 child followed by a 40 × 40 child. A batch adds a 60 × 40 child near the top left and then a 40 × 60 child farther down. The first arrival takes index zero, leaving shelves of heights 40 and 60. Every insertion of the second into that order exceeds height 100, so the batch is refused. Putting the 40 × 60 arrival beside the 60 × 60 child and the 60 × 40 arrival beside the 40 × 40 child yields shelves of heights 60 and 40 while preserving the held children's relative order.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: batch insertion commits to a local choice
- confidence: sure

## Quadtree arrivals reserve cells for siblings without moving those siblings into them
- where: packages/guides/src/layout/strategies/quadtree.ts:216 (arrive)
- scenario: With max depth 1, a 160 × 160 container holds two 10 × 10 children centered at (40, 40) and (120, 40). In one edit, shrink it to 80 × 80 and insert a third child near (20, 60). The arrival hook computes new cells for the two existing children and uses them to place the third. It returns a pose only for the newcomer, so the existing child at (120, 40) stays outside the resized container even though the layout reserved an inside cell for it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recomputed sibling assignments discarded
- confidence: sure

## A shelf layout can report no scrolling overflow while children still extend below it
- where: packages/guides/src/layout/strategies/pack.ts:108 (contentExtent)
- scenario: A 100 × 60 scroll-mode container holds two 100 × 80 rectangles stacked at y = 0 and y = 80. Resize its width to 50. Shelving now fails, so the resting layout preserves both poses, but contentExtent substitutes zero for the failed calculation and reports height 60. The scrolling host loses access to content that still extends to y = 160.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed shelving treated as empty extent
- confidence: sure

## Ring inset can push slots beyond a resized container's edges
- where: packages/guides/src/layout/strategies/arrangements.ts:98 (ringSlots)
- scenario: Use inset 30 in a 100 × 100 ring and resize the container to 20 × 20. The default top slot lands at y = 30 relative to the container, below its bottom edge. The inset drives the radius through zero, so further inset moves the slot outward and flips it to the other side instead of holding it at the center.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inset can produce negative radii
- confidence: sure

## A NaN cache limit disables per-container eviction
- where: packages/guides/src/layout/perContainer.ts:42 (createPerContainerStrategy)
- scenario: A host parses a nonnumeric cache setting into NaN and uses one dispatcher strategy for a changing set of container IDs. The size comparison is always false, so each factory result stays reachable until explicitly forgotten. The documented capacity limit should still bound the cache.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid limit bypasses eviction
- confidence: sure

## Sequence drop commits omit sibling pose changes at the same center
- where: packages/guides/src/layout/strategies/sequence.ts:162 (commitDrop)
- scenario: A supported custom sequencer assigns front and back slots to cards with the same center and different angles. Dragging a card onto another index shifts a sibling to a slot with a new angle at the same center. The reflow map contains the rotated sibling pose, but the commit emits no sibling op because its center is unchanged. The committed result should preserve the pose shown during reflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: center equality used as pose equality
- confidence: sure

## Deleting a child can leave a gap in a reject-mode shelf layout
- where: packages/guides/src/layout/strategies/pack.ts:94 (place)
- scenario: A 100 × 100 container with no gap holds, in order, rectangles sized 40 × 40, 60 × 40, 40 × 60, and 60 × 60. Delete the first rectangle. Greedy wrapping combines the next two, making two shelves 60 units tall. The pack rejects that arrangement and departure emits no pose changes, so the surviving first child stays at x = 40. Keeping the two tall rectangles on their existing shelf lets the first survivor move to x = 0 while preserving order and fitting height 100.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: greedy wrapping can increase height after deletion
- confidence: sure

## A zero-width child can change shelf order on the next reflow
- where: packages/guides/src/layout/strategies/pack.ts:51 (readingOrder)
- scenario: Pack a zero-width vertical child with ID z immediately before a 50-unit-wide child with ID a in a zero-gap shelf. After the first arrangement both have the same top-left, so the next reflow sorts a first and moves z 50 units right even though nothing changed. The stored arrangement should keep the sequence it just placed.
- evidence: read
- severity: low
- fix:
- size: design
- cause: coincident top-lefts lose order
- confidence: sure

## Files read

packages/guides/src/layout/perContainer.ts
packages/guides/src/layout/snaps.ts
packages/guides/src/layout/strategies/arrangements.ts
packages/guides/src/layout/strategies/freeform.ts
packages/guides/src/layout/strategies/index.ts
packages/guides/src/layout/strategies/pack.ts
packages/guides/src/layout/strategies/quadtree.ts
packages/guides/src/layout/strategies/sequence.ts

<!-- done: 11 findings, files read: 8 -->
