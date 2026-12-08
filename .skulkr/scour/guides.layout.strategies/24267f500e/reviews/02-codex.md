## Wrapping a strategy changes what its fit hook sees during child replacement
- where: packages/guides/src/layout/perContainer.ts:74 (createPerContainerStrategy)
- scenario: Replace a child in one batch in a growing container whose strategy defines fit but omits arrive and depart. The wrapper first calls fit with only the staying children and applies the resulting bounds, then calls fit again with the replacement included. The unwrapped strategy sees the full replacement once. For example, a fit that keeps children at their stored poses and sizes the container to their count observes and applies an intermediate shrink, and a fit that computes positions from the input bounds can write a different final arrangement.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts, packages/core/src/layout/types.ts
- size: design
- cause: synthesized hooks alter layout-pass dispatch
- confidence: sure

## A NaN cache limit disables per-container eviction
- where: packages/guides/src/layout/perContainer.ts:51 (createPerContainerStrategy)
- scenario: Pass max: Number(configValue) with a nonnumeric setting, then create and delete containers with new ids over time. Every strategy and its closed-over state is retained because size > NaN is always false. An invalid limit should preserve a bounded cache or be rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated cache limit
- confidence: sure

## A nullable cell rectangle crashes the legacy snap policy
- where: packages/guides/src/layout/snaps.ts:73 (isCellMeta)
- scenario: Give cellThenNearest a target with a valid origin, no hitBounds, and meta: { cellRect: null }, for instance a target with no measured cell yet. The type guard accepts null and rectContainsPointHalfOpen throws on r.x. The policy should skip containment for that target and still be able to pick it by origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: typeof null passes the rectangle guard
- confidence: sure

## Changing snap options gives the picker two different tolerances
- where: packages/guides/src/layout/snaps.ts:37 (nearestWithin)
- scenario: Create a picker with a shared options object whose tolerance is -5, then set tolerance to 1. A target four units away is accepted because the sign check reads 1 while the radius check uses the cached square of -5. Both checks should use the same tolerance value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed captured and live option reads
- confidence: sure

## A fixed ring inset can push slots outside a resized container
- where: packages/guides/src/layout/strategies/arrangements.ts:98 (ringSlots)
- scenario: Use inset: 30 on a 100-wide container, then resize its height to 20. The vertical radius becomes -20, so the default first slot lands at y = 30 relative to a container spanning y = 0 through 20. Pulling slots inward should stop at the collapsed axis or decline the arrangement when the inset cannot fit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: negative ellipse radius after inset
- confidence: sure

## An elliptical slot's angle does not point outward from the center
- where: packages/guides/src/layout/strategies/arrangements.ts:107 (ringSlots)
- scenario: Make an elliptical ring in a 200 by 100 container with start: Math.PI / 4 and use slot.angle to orient a child as the API describes. The slot's displacement from the center is about (70.7, 35.4), whose direction is about 26.6 degrees, but the child faces 45 degrees. The angle used to walk the ellipse is different from the outward direction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ellipse parameter used as facing angle
- confidence: sure

## A shelf can wrap children whose widths exactly fit at decimal scale
- where: packages/guides/src/layout/strategies/pack.ts:69 (shelve)
- scenario: With zero gap, offer widths 0.1 and 0.2 in a width-0.3 container that holds one shelf. The sum rounds to 0.30000000000000004, so the second child wraps and an otherwise fitting arrival is refused. The shelf should admit an exact-width fit within floating-point rounding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict extent comparison at a rounding boundary
- confidence: sure

## Narrowing a scrolling pack container can hide its remaining scrollable content
- where: packages/guides/src/layout/strategies/pack.ts:109 (contentExtent)
- scenario: Pack two 60 by 20 children in a 100 by 20 scroll container so the second sits at y = 20. Narrow the container to 50. No new shelf arrangement is possible, so sequenceLayout keeps both stored poses, but contentExtent substitutes a reach of zero when shelve returns null. The wheel scroll range becomes zero even though the second child still occupies the next shelf.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed packing discards the extent of retained poses
- confidence: sure

## A quadtree admits a child larger than its root cell
- where: packages/guides/src/layout/strategies/quadtree.ts:155 (depthOf)
- scenario: Drag or insert a 120 by 120 child into an empty 100 by 100 quadtree. depthOf returns zero, getDropTargets offers the root, and arrive also assigns it. The resulting child extends ten units past each edge. A child with no cell large enough should receive no target and its arrival should be refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth zero doubles as the no-fit case
- confidence: sure

## Quadtree arrival reserves moved sibling cells without moving the siblings
- where: packages/guides/src/layout/strategies/quadtree.ts:217 (arrive)
- scenario: In a single edit narrow a 100 by 100 maxDepth: 1 container to width 80 and insert a 40 by 40 child in its top-right quadrant. An existing 40 by 40 sibling centered in the old top-left quadrant starts at x = 5 and ends at x = 45. arrive reserves the new top-left cell for it but leaves its pose untouched, while placing the arrival at x = 40. The children overlap by five units even though the occupancy test found two disjoint cells.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupancy uses hypothetical sibling poses
- confidence: sure

## A greedy sequence arrival rejects a batch that fits
- where: packages/guides/src/layout/strategies/sequence.ts:190 (arrive)
- scenario: Batch insert width-8 C and width-9 D, in that order, into a 10 by 2 zero-gap pack with existing widths 1 (A) and 2 (B), all heights 1. Put C at the first shelf's origin and D far below the container so the resting-arrangement shortcut does not fire. C chooses index zero. No insertion of D into C,A,B fits in two shelves, so the batch is reverted. D,A,C,B fits exactly while preserving the existing A,B order.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nearest insertion is committed before checking later arrivals
- confidence: sure

## Sequence drop commits omit sibling pose changes at the same center
- where: packages/guides/src/layout/strategies/sequence.ts:162 (commitDrop)
- scenario: Use slots with a custom slotToPose that applies slot angles. Define an arrangement whose existing slot stays at the same point but changes angle when a second slot is added. Dropping an outside child into the second slot makes reflowPoses return the sibling's new rotation, while commitDrop omits the corresponding op because centerOf returns the same point. A consumer applying the returned ops gets a sibling pose different from the preview unless a later scene pass repairs it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center equality used as full pose equality
- confidence: sure

## Sharing a per-container strategy across documents can share the wrong state
- where: packages/guides/src/layout/perContainer.ts:46 (createPerContainerStrategy)
- scenario: Reuse one layout value across two scenes, each with a group explicitly given id "tray". Have the factory select a strategy from that group's node data. After the first scene is laid out, the second hits the first scene's cache entry and gets its settings and closure. Two distinct live containers should each get their own strategy.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts, packages/core/src/core/scene/layoutPass.ts, packages/editing/src/actions/move/layout/dropPass.ts
- size: design
- cause: document-local id used as global cache identity
- confidence: sure

## A zero-height shelf makes pack reorder itself on the next pass
- where: packages/guides/src/layout/strategies/pack.ts:54 (readingOrder)
- scenario: In a 10-wide zero-gap pack, child z is 6 wide and 0 high at y = 0, followed by child a, 6 wide and 10 high at y = 1. The first reflow wraps a but makes both top-left positions (0, 0). A second reflow breaks that tie by id, puts a first, and moves z to y = 10 with no change to the children or container. Reapplying the same layout should preserve its placement and order.
- evidence: read
- severity: low
- fix:
- size: design
- cause: degenerate shelves erase the stored reading order
- confidence: sure

## Sequence placement loses the dragged child's node metadata
- where: packages/guides/src/layout/strategies/sequence.ts:144 (getDropTargets)
- scenario: Use a custom sequencer that places children in slots of their node's data-defined size, with a default size for children lacking a node. The moving child has that node in the scene and existing children carry it through LayoutChild, but getDropTargets and reflowPoses rebuild the moving child with only id and pose. The preview uses its default size, while arrive sees the actual node and can reposition the drop or reject it.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts, packages/editing/src/actions/move/layout/dragged.ts, packages/editing/src/actions/move/layout/dropPass.ts
- size: design
- cause: drag-to-sequence conversion drops node context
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

<!-- done: 15 findings, files read: 8 -->
