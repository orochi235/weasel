## Failed keyed tween startup leaves the interrupted voices parked
- where: packages/animator/src/engine/offsetTween.ts:38 (startOffsetTween)
- scenario: Start a keyed target tween, then replace it with one whose destination the target setter rejects. The old tween is canceled and its voices parked. The replacement throws in commitOver before register can flush the park. If the caller catches the exception and calls cancelAll before the next frame, sweep leaves the park intact. The parked voices and any unrelated voices canceled in that batch stay in the mix until another frame runs.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: interrupt park lifetime extends across fallible startup without cleanup
- confidence: sure


## A keyed coast can finish on its first tick despite inheriting live momentum
- where: packages/animator/src/engine/offsetPhysics.ts:167 (startOffsetPhysics)
- scenario: Replace a moving keyed target coast with another coast on the same target without supplying a velocity. When the previous velocity is entirely in the ordinary target lane, replaces carries it into the new voice but carried excludes it. The new coast treats itself as stationary and finishes on its first tick, cutting off the inherited motion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial rest test ignores velocity inherited by the codec
- confidence: sure

## Switching a rotating spring to a coast can jump to a different orientation
- where: packages/animator/src/engine/offsetPhysics.ts:206 (startOffsetPhysics.setTarget)
- scenario: Spring a quaternion target with an explicit from that differs from its committed rotation, so that a move about X and a rest about Y both remain. Without a hold, the spring's own offset is move ⊗ rest. On setTarget(null) the target absorbs move into its committed rotation and the new coast shows rest on top, swapping the two factors. The orientation should stay continuous when the spring force is removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotation factors are reordered when the move is committed
- confidence: sure

## Canceling from the coast transition's setter commits the spring move twice
- where: packages/animator/src/engine/offsetPhysics.ts:206 (startOffsetPhysics.setTarget)
- scenario: A scalar target spring has committed 100 and has a remaining move of -40. Call setTarget(null) with a target setter that stores the assigned value and synchronously cancels the handle on this write. The transition stores 60, then cancellation still sees the live -40 move and stores 20. The left check runs after both writes. The target should stop at 60.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition invokes the setter before removing the move from cancellation bookkeeping
- confidence: sure

## Canceling all animations before the next frame retains empty table lanes
- where: packages/animator/src/engine/lanes.ts:188 (createLanes.sweep)
- scenario: Reuse an animator across short-lived views that each create a new target table, start a row spring and cancelAll before the first frame. The halt path sweeps the released slots but each empty lane stays in the map under its table object. Repeating this lifecycle without frames retains one lane and table per view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty lane eviction requires frames even when teardown halts them
- confidence: sure

## Canceling one of two rotating tweens commits it through the other tween
- where: packages/animator/src/engine/offsets.ts:128 (commitOffset)
- scenario: Run two explicit-from tweens with interrupt false on the same quaternion target. At a frame where the first contributes an X rotation A and the second contributes a Y rotation B, the lane shows A ⊗ B ⊗ committed. Cancel the first tween. Its offset is absorbed directly into committed and the surviving tween now shows B ⊗ A ⊗ committed. Those orientations differ. Canceling should preserve the displayed orientation at the point of cancellation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/offsetPhysics.ts
- size: design
- cause: individual quaternion offsets are committed as if composition commuted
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
