## Grabbing a coasting selection can record an unrelated edit as part of the flick
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:174 (coast.stop)
- scenario: Flick two nodes so one stops at a boundary while the other keeps traveling. Move the stopped node separately, then start another drag of the traveling node. Stopping the coast overwrites the stopped node's ownership snapshot with the edited pose, so undoing the new flick record can revert that unrelated edit.
- evidence: read
- severity: medium
- size: function
- cause: stop refreshes ownership snapshots without checking for intervening writes
- confidence: sure

## Canceling a fallback coast on its start event leaves its preview installed
- where: packages/core/src/animation/behaviors/coastByWrite.ts:95 (coastByWrite)
- scenario: Use a preview-only adapter and cancel the decay from an animator start watcher, as demonstrated for animations in packages/core/src/animation/wrappers/animateLifecycle.test.ts. The start event fires before decay returns and the coast registers its cancel watcher afterward. The move suppresses its own commit, and the canceled decay never clears the release preview or records the flick.
- evidence: read
- severity: medium
- size: function
- cause: cancel subscription installed after synchronous start notification
- confidence: sure

## Canceling a targeted coast on its start event strands the rider
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:111 (launch)
- scenario: Use the start watcher cancellation pattern in packages/core/src/animation/wrappers/animateLifecycle.test.ts with a scene-backed flick. The cancel event arrives while the rider handle is null, then launch assigns the already-retired handle. The coast remains registered and no completion records the move.
- evidence: read
- severity: medium
- size: function
- cause: synchronous cancellation precedes rider handle assignment
- confidence: sure

## Finished data targets accumulate after node deletion
- where: packages/core/src/animation/dataTarget.ts:153 (sceneDataTarget)
- scenario: Repeatedly insert a node with a fresh ID, animate its opacity to completion, and delete it. Completion clears the override while the node exists and deletion never removes the cached target. Each deleted node's field target and its captured value remain in the live scene's cache unless someone asks for that deleted ID and field again.
- evidence: read
- severity: medium
- size: design
- cause: strong cache entries have no removal hook
- confidence: sure

## The documented quarter-turn offset points the negative y axis along the path
- where: packages/core/src/animation/pathMotion.ts:74 (pathMotion)
- scenario: On a rightward horizontal path use orient: true and rotationOffset: Math.PI / 2, the documented setting for pointing +y along the path. Rotation is +π/2, mapping local +y to world −x. Local +y needs a −π/2 offset to point right.
- evidence: read
- severity: low
- size: line
- cause: documentation reverses the offset sign
- confidence: sure

## A flick inside a rotated container coasts in the wrong direction
- where: packages/core/src/animation/behaviors/momentum.ts:136 (momentum.onEnd)
- scenario: Flick a child rightward inside a container rotated by π/2. The move action converts the drag delta to the parent's local coordinates before populating current. Momentum uses the pointer's world-space velocity directly with the stored child pose, so the coast continues downward on screen. World-space bounds are also compared against local corners.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastOnTargets.ts, packages/core/src/animation/behaviors/coastByWrite.ts
- size: design
- cause: world-space motion combined with stored-space poses
- confidence: sure

## Flicking an envelope leaves its independently positioned descendants behind
- where: packages/core/src/animation/behaviors/momentum.ts:138 (momentum.onEnd)
- scenario: Flick a group whose descendants the move action translates independently, as it does for descendants under an envelope. The drag previews the descendants and supplies their release poses in current. Momentum claims the commit but coasts and records only draggedIds, so those descendants snap back when the drag preview clears.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastByWrite.ts, packages/editing/src/actions/move/commit/index.ts
- size: design
- cause: momentum claims the entire gesture but only accounts for dragged roots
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

<!-- done: 7 findings, files read: 10 -->
