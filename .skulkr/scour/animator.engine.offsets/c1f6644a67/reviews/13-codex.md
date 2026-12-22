## A same-key coast stops on its first tick despite inheriting velocity
- where: packages/animator/src/engine/offsetPhysics.ts:167 (startOffsetPhysics)
- scenario: Replace a moving scalar coast on a normal target with another coast of the same key and omit velocity. The replacement rest voice inherits the old velocity through blits, but carried excludes the target's own subject, so still is true and the first forward tick ends the coast while it is moving.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: early completion checks only the separately carried velocity
- confidence: sure

## A failed replacement leaves its interrupt parked
- where: packages/animator/src/engine/offsetTween.ts:48 (startOffsetTween)
- scenario: Start a keyed tween and replace it on the same target with a destination that the target setter rejects, while accepting the previous tween's stop value. The interrupt parks the old voices, commitOver detaches and throws, and register never runs its flush. A later unrelated cancellation can also park its voices under the abandoned claim. The same sequence works with a spring replacement.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/core.ts, packages/animator/src/engine/context.ts
- size: design
- cause: interrupt cleanup tied to successful passage to registration
- confidence: sure

## Canceling before the next frame retains empty table lanes
- where: packages/animator/src/engine/lanes.ts:188 (createLanes)
- scenario: On a persistent animator, create a fresh target table, start a row animation and call cancelAll before a frame. The sweep clears departed slot values but keeps the empty lane keyed by the table's group. Repeating this with new tables and immediate cancelAll grows the retained group map indefinitely because only frame retires lanes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sweep omits empty group retirement
- confidence: sure

## Spring retargeting can jump between noncommuting rotations
- where: packages/animator/src/engine/offsetPhysics.ts:226 (startOffsetPhysics.setTarget)
- scenario: On a standalone quaternion target, run a spring toward identity while its current move offset M is a nonzero X rotation. Retarget to a Y rotation Y. The shift is inverse(Y), and move prepends it to M, so the new visible value is inverse(Y) * M * Y instead of M. The axis visibly changes at the retarget.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: function
- cause: destination compensation composed on the wrong end
- confidence: sure

## Canceling from a setter during the switch to coast commits the move twice
- where: packages/animator/src/engine/offsetPhysics.ts:205 (startOffsetPhysics.setTarget)
- scenario: With a scalar spring traveling toward 100 and currently showing 60, call setTarget(null). A setter stores 60 and, as a one-shot reaction, cancels the spring. Cancellation still sees the old move offset of -40 and absorbs it into the just-written 60, leaving 20 instead of 60. The left check only runs after this second commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: setter runs before the move being committed is retired
- confidence: sure

## Canceling a split quaternion spring under a hold reverses its offset order
- where: packages/animator/src/engine/offsets.ts:128 (commitOffset)
- scenario: On a standalone quaternion target with an additive hold, use an explicit spring from whose offset has a noncommuting remainder R beside the destination move M. Immediately after cue, the two voices show M * R over the held base. Cancel while the hold remains. The move goes into committed and the remainder goes into beside, which reads on the outside of committed. Even an additive hold of identity then sees R * M instead of M * R.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/targetRead.ts
- size: design
- cause: additive commit split assumes rotations commute
- confidence: sure

## Starting a row animation from a table's final show loses its table registration
- where: packages/animator/src/engine/offsets.ts:299 (createTargetBook.show)
- scenario: A table's show callback starts a follow-up row tween when the last preceding row tween completes. show captured the count of zero before invoking fill, and deletes the table after the callback increments the count. Subsequent frames skip updates to the table's shown columns, and detach subtracts from a missing count.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale count used after user callback
- confidence: sure

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetMath.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/parks.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 7 findings, files read: 7 -->
