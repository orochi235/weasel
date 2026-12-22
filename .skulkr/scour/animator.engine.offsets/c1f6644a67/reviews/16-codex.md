## A failed target start leaves interrupted voices parked
- where: packages/animator/src/engine/offsetPhysics.ts:127 (startOffsetPhysics)
- scenario: Start a keyed spring, then replace it with another target spring whose destination setter throws. The interrupt parks the old voices, but the failed commit exits before registration can flush them. Future stops can also accumulate in the abandoned park. The old voices should be released when the replacement fails. The target tween has the same registration gap.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts
- size: function
- cause: park cleanup tied to successful registration
- confidence: sure

## A quiet spring can finish while paused
- where: packages/animator/src/engine/offsetPhysics.ts:48 (restWaits)
- scenario: Pause a target spring without an onTick, then set its target to its current resting destination while its voice is still within the settle threshold. Alternatively, set a paused coast's velocity to zero. The after-frame callback checks landed and finishes the handle without checking whether it is paused. The callback should honor the same pause state as the regular tick.
- evidence: read
- severity: medium
- size: function
- cause: after-frame completion bypasses animation timing
- confidence: likely

## Retargeting a rotation spring can jump before time advances
- where: packages/animator/src/engine/offsetPhysics.ts:226 (startOffsetPhysics)
- scenario: Start a target spring from its committed orientation toward a different orientation, then retarget mid-flight about a different axis. If M is the remaining move and S is the offset from the new commitment back to the previous commitment, the new move must be M times S to preserve the displayed rotation. The call to voices.move composes S times M, which generally shows a different orientation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: function
- cause: reversed quaternion composition for the commitment shift
- confidence: sure

## A keyed coast ends on its first tick despite inheriting velocity
- where: packages/animator/src/engine/offsetPhysics.ts:167 (startOffsetPhysics)
- scenario: On a plain numeric target, interrupt a spring that is moving quickly with animator.physics({ target, to: null, cancelKey }) using the same key and no explicit velocity. The new voice takes over the old subject's velocity through replaces. claimKey excludes that subject from carried, so still is true and the first forward tick finishes the coast without checking the inherited speed. Its momentum should carry it beyond the first tick.
- evidence: read
- severity: medium
- size: function
- cause: initial coast test ignores velocity transferred by replaces
- confidence: sure

## Canceling all before a frame retains empty lanes for discarded target tables
- where: packages/animator/src/engine/lanes.ts:188 (createLanes)
- scenario: Repeatedly create a fresh target table, start a tween on a row, and call cancelAll before the next frame, as when repeatedly replacing a preview. Each start creates a lane keyed by a fresh group object. The cancelAll sweep clears gone slots, but only frame can delete the lane and cancelAll halts that frame. The animator retains one or more empty lanes per discarded table until frames resume.
- evidence: read
- severity: medium
- size: function
- cause: halt sweep omits empty lane retirement
- confidence: sure

## Canceling all before a frame retains quiet spring steering callbacks
- where: packages/animator/src/engine/offsetPhysics.ts:48 (restWaits)
- scenario: In one synchronous loop, start a quiet target spring on a fresh target, call setVelocity, then call cancelAll. Each steering call appends a closure over the spring and target to afterTicks, and cancelAll halts the requested frame without removing it. Repeating the sequence retains each canceled spring and target until a later frame runs. Canceling the spring should also release its queued steering work.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/context.ts
- size: design
- cause: queued steering callbacks have no cancellation path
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
