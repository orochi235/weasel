## Stopping a group coast records an independent edit to an already stopped rider
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:174 (coastOnTargets, coast.stop)
- scenario: Flick two selected nodes so A hits a boundary and B keeps traveling. Edit A's pose after it stops, then grab B before the next frame. The stop loop replaces A's ownership baseline with the edited pose although A has no remaining decay. The flick then records A's independent edit and undoing the flick returns A to its pre-drag pose. The coast should exclude A after losing ownership.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional ownership baseline refresh on stop
- confidence: sure

## Momentum samples omit the pointer displacement on release
- where: packages/core/src/animation/behaviors/momentum.ts:125 (momentum, onEnd)
- scenario: A fast drag delivers one move, then a pointer-up farther along within the sampling window. The coast starts at the release pose but computes velocity from the preceding move samples. A release that reverses direction can therefore coast in the old direction, and a fast last segment after a slow move can be ignored. The release coordinates and time should contribute to the estimate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: velocity estimate ends at the last move event
- confidence: likely

## A start watcher can cancel a coast before it can clean up
- where: packages/core/src/animation/behaviors/coastByWrite.ts:55 (coastByWrite)
- scenario: An animator watcher calls cancelAll when the decay starts, for example when a view is being torn down. The start event runs inside animator.decay. The write path has yet to register its cancel watcher and leaves the release preview and coast behind. The target path has its watcher but has yet to assign the handle ID it matches on, so it also misses cancellation and never records the flick.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastOnTargets.ts
- size: function
- cause: synchronous lifecycle events precede handle registration
- confidence: sure

## Momentum changes direction after release inside a rotated parent
- where: packages/core/src/animation/behaviors/momentum.ts:139 (momentum, onEnd)
- scenario: Drag a child right on screen inside a group turned 90 degrees. The move action converts the drag delta into the child's stored frame in draggedStoredPose. Momentum passes the world pointer velocity into both coast paths, which translate the stored pose along those numeric axes. The child coasts vertically on screen instead of continuing right.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastOnTargets.ts, packages/core/src/animation/behaviors/coastByWrite.ts, packages/editing/src/actions/move/commit/index.ts
- size: design
- cause: world velocity applied in stored pose coordinates
- confidence: sure

## A delete followed by an animation frame can reinstall a removed node's data override
- where: packages/core/src/animation/dataTarget.ts:141 (sceneDataTarget, show)
- scenario: Delete a node while a long opacity animation is running. The scene session clears its overrides, but the next frame sees replaced() as false for a missing node and reinstalls a ply for that ID. The node is absent and the override should stay cleared through the remaining animation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deletion bypasses the show callback's liveness check
- confidence: sure

## Completed data targets accumulate as animated nodes are deleted
- where: packages/core/src/animation/dataTarget.ts:120 (sceneDataTarget, rest)
- scenario: In a long-lived scene, repeatedly add a node, animate its opacity to completion, and delete it. Completion clears the shown field while the node still exists. Deletion then has no shown field or running animation to clean up, and the target table retains each deleted node's target unless a caller explicitly requests that missing target again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: strong target cache has no eviction on deletion
- confidence: sure

## Starting a new field animation can restore an old field override after loading a scene
- where: packages/core/src/animation/dataTarget.ts:65 (showDataField)
- scenario: Animate color and opacity on one node, load a scene with a replacement at the same ID, and start animating opacity on the replacement before the next frame. Loading clears the override ply but leaves both fields in the table. Resolving the new opacity target drops only old opacity, and reshow reinstalls old color on the replacement until its old animation gets another chance to run. The replacement should immediately show its own stored color.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared field table is keyed by ID without incarnation
- confidence: sure

## Clip binding cannot configure axes for data fields that need them
- where: packages/core/src/animation/clipTargets.ts:36 (sceneClipTargets)
- scenario: Bind a clip to a lens that selects a nested numeric record, such as a style with separate fill and stroke records. The lens type accepts it, and sceneDataTarget supports an explicit axes mapping, but clip binding always calls it without axes. Binding throws unless the caller separately initializes the same cached target first.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: clip lens registration has no axes field
- confidence: sure

## A diagonal coast stops farther along the edge on a slow frame
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:154 (coastOnTargets, tick)
- scenario: Flick diagonally with boundary set to stop. If the corner travels from (90, 20) to (110, 40) in a frame and the right edge is x=100, the first contact is (100, 30). Both coast paths clamp only x and settle at (100, 40), using travel that occurred after contact on y. A faster frame cadence settles the same flick closer to (100, 30).
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastByWrite.ts, packages/core/src/animation/behaviors/coast.ts
- size: function
- cause: endpoint clamping substitutes for first boundary contact
- confidence: sure

## Files read

packages/core/src/animation/behaviors/coast.ts
packages/core/src/animation/behaviors/coastByWrite.ts
packages/core/src/animation/behaviors/coastOnTargets.ts
packages/core/src/animation/behaviors/momentum.ts
packages/core/src/animation/clipTargets.ts
packages/core/src/animation/dataTarget.ts
packages/core/src/animation/departures.ts
packages/core/src/animation/index.ts
packages/core/src/animation/motionMs.ts
packages/core/src/animation/pathMotion.ts

<!-- done: 9 findings, files read: 10 -->
