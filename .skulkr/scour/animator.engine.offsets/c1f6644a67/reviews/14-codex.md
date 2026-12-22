## A coast replacing a moving tween can finish on its first tick
- where: packages/animator/src/engine/offsetPhysics.ts:167 (startOffsetPhysics)
- scenario: Start a linear tween on a scalar target with a cancel key, advance halfway, then call physics with the same target and key, to: null, and velocity omitted. The new rest voice inherits the tween velocity via blits replacement, but `carried` excludes those same-subject voices. With no other velocity to carry, the first forward tick finishes the coast even though the replacement voice is moving above the rest threshold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early rest check excludes inherited voice velocity
- confidence: sure

## Retargeting a moving rotation can jump immediately
- where: packages/animator/src/engine/offsetPhysics.ts:226 (startOffsetPhysics setTarget)
- scenario: Start a quaternion spring toward a turn about X, advance halfway, then retarget toward a turn about Y. With current move offset M, old destination A and new destination B, the new move must be M ⊗ A ⊗ inverse(B) to preserve M ⊗ A. The retarget prepends A ⊗ inverse(B) to M, so the shown rotation changes immediately when those rotations do not commute.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: function
- cause: destination shift composed at the wrong end
- confidence: sure

## A rejected replacement path can stop the animation it was replacing
- where: packages/animator/src/engine/offsetTween.ts:43 (startOffsetTween)
- scenario: Use the rounding target setter from interpolatorThrow.test.ts, leaving a keyed tween at 22.22 before replacement. A replacement factory accepting fractional starts but throwing at 22 succeeds in the preflight, then throws when called again with the rounded committed start. The previous tween has already been interrupted, violating the preflight's promise to leave it running if the path throws.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preflight and actual start can differ after setter normalization
- confidence: sure

## Canceling the outer rotation in a pair changes the remaining rotation's frame
- where: packages/animator/src/engine/offsets.ts:128 (commitOffset)
- scenario: Run two tweens from distinct rotation axes toward the same committed identity on a quaternion target, concurrently, so their folded offsets are A ⊗ B. Cancel the older outer tween mid-flight. Its offset A is written into the committed value, leaving B evaluated over A on the next frame. With noncommuting X and Y turns the result is B ⊗ A instead of A ⊗ B at the cancellation boundary.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/targetRead.ts
- size: design
- cause: cancel moves a rotation across other factors in the product
- confidence: sure

## Halting an animator retains emptied target table lanes
- where: packages/animator/src/engine/lanes.ts:188 (createLanes sweep)
- scenario: In a hosted animator, create a target table, animate a row, tick once, and call cancelAll. Then start and cancel fresh tables before the host delivers another frame. cancelAll only sweeps retired slots and never retires the lanes, retaining every table and its buffers until enough idle frames run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle lane pruning requires a frame after halt
- confidence: sure

## A failed keyed tween start leaves the interrupted voice parked while halted
- where: packages/animator/src/engine/offsetTween.ts:48 (startOffsetTween)
- scenario: Animate a scalar target under a key and replace it with a tween to a destination its setter rejects, while permitting the earlier tween's stopping value. The interrupt parks the earlier voice, then commitOver throws before registration can flush the park. Calling cancelAll immediately, before the host delivers another frame, halts the animator and sweeps lanes without flushing parks. The interrupted voice still holds its slot and target even though the animator reports no active animations.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/codec.ts
- size: design
- cause: interrupt park outlives failed registration
- confidence: sure

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetMath.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/parks.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 6 findings, files read: 7 -->
