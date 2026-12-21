## A keyed coast can stop immediately after inheriting a moving voice
- where: packages/animator/src/engine/offsetPhysics.ts:167 (startOffsetPhysics)
- scenario: Interrupt a moving scalar spring on an ordinary target with a same-key physics call with `to: null` and no velocity. The new voice takes over the old velocity via blits' `replaces`, but `carried` excludes voices on the target's own subject. The first tick takes the still branch even when the new voice is moving well above the threshold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early completion uses the fallback velocity instead of the cued velocity
- confidence: sure

## A throwing destination setter leaves an interrupt parked
- where: packages/animator/src/engine/offsetPhysics.ts:131 (startOffsetPhysics), packages/animator/src/engine/offsetTween.ts:48 (startOffsetTween)
- scenario: Replace a keyed animation on a target whose setter accepts the current value but throws for the new destination. The old animation is canceled and its voices are parked. The new animation throws before registering, so the park survives and captures subsequent voice stops too. Later animations on a shared subject can mix with retained voices. An aborted start should release the park.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/context.ts, packages/animator/src/engine/core.ts
- size: design
- cause: park cleanup depends on successful arrival at registration
- confidence: sure

## Retargeting a spring to a coast feeds move velocity into the coast
- where: packages/animator/src/engine/offsetPhysics.ts:209 (startOffsetPhysics.setTarget)
- scenario: Start a spring under a full-weight row hold with no explicit from or velocity. Its move is entirely covered, so the row stays still. Call `setTarget(null)` mid-flight. The newly exposed coast receives the whole spring's velocity, including the covered move, so the previously stationary row starts drifting over the hold. The transition should preserve the velocity of the visible contribution.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: function
- cause: transfer ignores the hold's weight on the move velocity
- confidence: likely

## Canceling the first of two rotation offsets can jump the target
- where: packages/animator/src/engine/offsets.ts:128 (commitOffset)
- scenario: On a quaternion target committed to identity, start two tweens to identity with explicit nonidentity starts about different axes and no cancel key. With both in flight the mix shows the first offset composed with the second. Cancel the first and it is written into the base under the second, reversing the multiplication order and visibly changing the orientation despite the cancel contract.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a noncommuting offset is moved across another live offset
- confidence: sure

## Reasserting coast mode in onTick prevents a settled coast from completing
- where: packages/animator/src/engine/offsetPhysics.ts:198 (startOffsetPhysics.setTarget)
- scenario: Use a physics onTick callback to apply the current control state with setTarget(null) every frame while in coast mode. Even once the voice lands, the no-op marks the coast as steered and suppresses finish every frame, leaving the handle active and onDone unfired.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: steering revision advances before detecting a no-op
- confidence: sure

## A rounding setter can cause a tween factory to throw after the old tween was canceled
- where: packages/animator/src/engine/offsetTween.ts:43 (startOffsetTween)
- scenario: Use the rounding target from interpolatorThrow.test.ts, which predicts a start near 22.22 and commits 22 when the old tween is canceled. A factory that supports the predicted value but throws at 22 passes the preflight, runs a second time with the committed start, and fails after canceling the old tween. The existing factory-failure contract leaves the old animation running.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallible path creation is repeated after the interrupt
- confidence: sure

## A rounded destination shifts the starting value of an offset animation
- where: packages/animator/src/engine/offsetTween.ts:48 (startOffsetTween), packages/animator/src/engine/offsetPhysics.ts:131 (startOffsetPhysics)
- scenario: Use a scalar target whose setter rounds as in interpolatorThrow.test.ts. Start at 0 and tween or spring to 10.4 without an explicit from. The setter commits 10 but the initial offset is -10.4, so the target immediately reads -0.4. Starting without from should preserve the starting display.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offsets use the requested destination even when the stored destination differs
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
