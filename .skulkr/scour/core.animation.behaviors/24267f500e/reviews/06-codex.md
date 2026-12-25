## Animated data targets accumulate after their nodes are deleted at rest
- where: packages/core/src/animation/dataTarget.ts:119 (sceneDataTarget)
- scenario: Animate fields on nodes with freshly allocated IDs, wait for the animations to settle, then delete the nodes while keeping the scene open. The rest callback ran while each node was present, and deleting it triggers no further callback. The scene's target table keeps each target, lens and last field value indefinitely unless someone asks for that deleted ID again.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: target eviction depends on subsequent target activity or lookup
- confidence: sure

## A flick inside a rotated group coasts along the wrong axis
- where: packages/core/src/animation/behaviors/momentum.ts:136 (onEnd)
- scenario: Flick a child to the right inside a group whose child frame is rotated 90 degrees. The drag converts the pointer's world displacement to the child's stored frame, but both coast implementations add the raw world velocity to the stored pose, so the child turns 90 degrees on release. World bounds are likewise tested against its local corner.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coast.ts, packages/core/src/animation/behaviors/coastByWrite.ts, packages/core/src/animation/behaviors/coastOnTargets.ts
- size: design
- cause: stored poses and world velocity share one coordinate calculation
- confidence: sure

## Canceling before the next coast frame can overwrite an undo
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:175 (stop)
- scenario: Flick a node, undo an earlier transform of it, then grab it or cancel its pose key before the next animator tick. Cancellation commits the remaining coast offset to the undone pose. Both stop and the external cancel watcher then adopt that committed pose as seen, allowing flickOps to record the node. The ordinary tick detects the changed stored pose and drops the rider instead.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cancellation accepts the committed pose before checking ownership
- confidence: sure

## Tweening a coasting node without history leaves the coast running
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:117 (launch)
- scenario: Call tweenPose with recordOp false on a scene-backed coasting node. The tween uses interrupt false, and without an op it does not change the committed destination before starting. The coast's watcher sees no interrupt and its ownership check sees no change, so it keeps adding travel even though momentum documents that tweenPose ends the coast.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseHelpers.ts
- size: design
- cause: coast takeover relies on a committed history write or a key interrupt
- confidence: likely

## Path anchors ignore the affine frame of poses wrapped by a descriptor
- where: packages/core/src/animation/pathMotion.ts:76 (at)
- scenario: Use pathMotion with a descriptor that wraps a framed box and returns the inner box from getBounds, and set anchor to its top-left. A horizontal stretch about the center moves the drawn corner, but poseFrameOf receives the wrapper and falls back to a rotation-only calculation. The visible corner stays offset from the path by the stretch.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: frame is read from the raw pose instead of the descriptor's framed bounds
- confidence: sure

## A coast canceled by an animator start listener never settles through momentum
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:113 (launch)
- scenario: An animator watcher synchronously cancels a newly started decay, for example when unloading a canvas in response to its animation starting. The animator emits start inside register, before launch has assigned the handle. The nested cancel is missed by the handle comparison. The write-based coast subscribes only after decay returns, so it misses the same cancel and can leave the release preview installed. In both cases the gesture suppresses the ordinary commit and the canceled coast stays registered in the behavior.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/behaviors/coastByWrite.ts
- size: function
- cause: cancellation bookkeeping is installed after synchronous start notification
- confidence: sure

## A diagonal coast under stop travels too far along the second axis
- where: packages/core/src/animation/behaviors/coastByWrite.ts:72 (coastByWrite)
- scenario: Flick diagonally toward a vertical edge with boundary stop. If a frame samples the coast after it crossed the edge, its horizontal position is corrected to the edge while its vertical position is kept from the later sample. The target-based coast makes the same correction. The resting point should be the point of first contact, so its along-edge coordinate currently varies with frame cadence.
- evidence: read
- severity: low
- fix: packages/core/src/animation/behaviors/coastOnTargets.ts
- size: function
- cause: endpoint clamping does not determine the first intersection of travel with the bounds
- confidence: sure

## A target-based coast can discard inward velocity at a boundary
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:155 (tick)
- scenario: Release a box just outside the left bound while flicking it rightward, with boundary continue. If the first frame is still outside, the coast snaps to the edge and zeros the rightward velocity even though that component would take the box into the permitted area. The write-based coast keeps evaluating the rightward travel and eventually enters the area.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: a clamped coordinate is treated as outward motion regardless of velocity
- confidence: sure

## Clip binding silently drops data lenses whose names contain dots
- where: packages/core/src/animation/clipTargets.ts:34 (sceneClipTargets)
- scenario: Register a lens named style.opacity and bind a data:card.style.opacity clip track. Binding looks for an opacity lens on card.style, so it silently resolves no target or animates a different field if those names also exist. The public lenses record accepts dotted field names and the naming syntax gives callers no way to disambiguate them.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: the target-name delimiter is accepted in both unescaped name components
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
