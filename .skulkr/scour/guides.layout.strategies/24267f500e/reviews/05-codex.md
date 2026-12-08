## A NaN cache limit disables per-container eviction
- where: packages/guides/src/layout/perContainer.ts:51 (createPerContainerStrategy)
- scenario: Pass a cache limit parsed from an empty or invalid numeric setting as NaN, then visit or recreate containers with distinct IDs → every built strategy stays in the map because the eviction comparison never succeeds, even as the number of containers grows past the default limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked cache limit
- confidence: sure

## Null legacy cell metadata crashes snap selection
- where: packages/guides/src/layout/snaps.ts:73 (isCellMeta)
- scenario: Pass a drop target with `meta: { cellRect: null }` and no containing hitBounds, as a caller can when its optional cell rectangle is absent → the type guard accepts null and containment dereferences it instead of proceeding to the other targets or the nearest-origin fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: typeof null passes the metadata guard
- confidence: sure

## Ring slots can point inward after an inset crosses an axis
- where: packages/guides/src/layout/strategies/arrangements.ts:97 (ringSlots)
- scenario: Use the default start, an inset of 30, and a 200 × 40 container → the vertical radius becomes -10, so the first slot is below the center at (100, 30) while its angle still points upward. A slotToPose that rotates the child to face outward instead points it toward the center.
- evidence: read
- severity: low
- fix:
- size: function
- cause: negative inset-adjusted radius
- confidence: sure

## The per-container wrapper reflows survivors before mixed edits that would only call arrive
- where: packages/guides/src/layout/perContainer.ts:74 (createPerContainerStrategy)
- scenario: Wrap a strategy with arrive and childPoses but no depart, then replace one child with another in the same edit. The bare strategy's arrive sees the survivors where they were. The wrapper advertises depart, so the scene first calls childPoses on the reduced set and writes those poses. An arrive implementation that fills the vacated slot from the survivors' positions now sees different slots occupied.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: synthesizing a departure hook changes mixed-edit dispatch
- confidence: sure

## Reject-mode packing advertises shelves that it never places
- where: packages/guides/src/layout/strategies/pack.ts:108 (contentExtent)
- scenario: Resize a reject-mode container holding two 60 × 40 children to 100 × 50. The shelf calculation needs 80 units of height, so place returns null and childPoses leaves the stored poses alone. Even if the children were previously side by side and end at y=40, contentExtent reports height 80 for the unplaced second shelf, exposing a blank vertical scroll range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: extent calculation bypasses the overflow rule
- confidence: sure

## An oversized quadtree child is offered the root cell
- where: packages/guides/src/layout/strategies/quadtree.ts:155 (depthOf)
- scenario: Drop or insert a 120 × 120 child into an empty 100 × 100 quadtree. depthOf returns zero, which both getDropTargets and arrive accept as a fitting cell. The child is centered at (-10, -10) relative to the container and overhangs every edge instead of being refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root depth doubles as the no-fit result
- confidence: sure

## A sequence drop discards sibling pose changes that leave the center fixed
- where: packages/guides/src/layout/strategies/sequence.ts:161 (commitDrop)
- scenario: Use a Sequencer whose place callback scales all children to a common size when a large child joins, keeping some siblings at the same centers. reflowPoses previews those resized poses, but commitDrop omits their ops because moved only compares centers. A caller applying the returned ops sees the dragged child land and the stationary siblings retain their old sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: position equality substituted for pose equality
- confidence: sure

## Sequence arrivals can mistake distinct slots for rounding error far from the origin
- where: packages/guides/src/layout/strategies/sequence.ts:102 (moved)
- scenario: Use rowSlots in a unit-wide container at x=1,000,000,000. Existing child a is at x+0.5 and inserted child z is at x+0.125, both at the row's y center. Both are nearest the new left slot (a ties and takes the first), so reading the two-child order breaks the tie by ID as a,z. The roughly one-unit tolerance treats both poses as already arranged and sends z to x+0.75. Inserting by nearest slot would send z to x+0.25.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding tolerance scales with absolute world coordinates
- confidence: sure

## Greedy arrival placement can reject a whole batch that fits in a packed container
- where: packages/guides/src/layout/strategies/sequence.ts:189 (arrive)
- scenario: Insert five height-one children into an empty 10 × 2 reject-mode pack, in widths 4,4,6,2,4, with centers (2,0.5), (6,0.5), (3,1.5), (7,1.5), (2,2.5). Each of the first four takes its nearest position, forming shelves [4,4] and [6,2]. The last width-four child needs a third shelf at every insertion index, so the entire edit is refused. Reconsidering earlier arrivals can fit them on shelves [4,6] and [4,4,2].
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/pack.ts
- size: design
- cause: committing each tentative insertion before checking remaining arrivals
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

<!-- done: 9 findings, files read: 8 -->
