## Canceling the outer rotation leaves a spurious rotation until the next frame
- where: packages/animator/src/engine/offsets.ts:36 (bump)
- scenario: Start two additive rotation tweens on one ordinary target. Let a frame read offsets A and B about different axes in that order, then cancel A. The cached lane rotation is A⊗B and the stop appends A⁻¹ to the adjustment, so the next immediate read uses A⊗B⊗A⁻¹. The remainder must be B, with the rotation committed by cancellation handled separately. For a cancellation that skips commit, this directly shows the wrong orientation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/targetRead.ts, packages/animator/src/engine/tweenVoices.ts, packages/animator/src/engine/springVoices.ts
- size: design
- cause: Inverse appended to a noncommutative product without tracking voice position
- confidence: sure

## Scaling a rotation's angle changes its velocity incorrectly when its axis is moving
- where: packages/animator/src/engine/offsetMath.ts:322 (scaleVelocityBy)
- scenario: Retarget a spring that has both an active rotational move about X and an angular velocity about Y, then release a partial hold and retarget again so unkeep scales the move. For a 90-degree X rotation whose axis is tipping toward Y at constant angle, the derivative of its half-angle rotation points along Y alone. The helper scales the local angular velocity by one half and transports it to the scaled orientation, producing a Z component as well. The spring changes its visible turning speed and direction when the kept share is folded in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Scalar angular-velocity scaling used in place of the derivative of quaternion angle scaling
- confidence: sure

## Committing a canceled rotation puts it on the wrong side of a surviving rotation
- where: packages/animator/src/engine/offsets.ts:133 (commitOffset)
- scenario: Run two overlapping rotation tweens on a single target with current offsets A then B about distinct axes, and cancel A with the default commit behavior. Before cancellation the target shows A⊗B⊗C over its committed orientation C. After the next lane read, the target shows B⊗A⊗C, because cancellation put A directly onto C. The cancellation contract requires the pose to stay where it was, with B continuing its travel.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/offsetPhysics.ts
- size: design
- cause: Commit moves a factor through a noncommuting surviving factor
- confidence: sure

## A target show callback can make frame traversal repeat indefinitely
- where: packages/animator/src/engine/offsets.ts:313 (createTargetBook.show)
- scenario: A target's show callback replaces its current tween by cancel key, guarded against nested calls so the replacement's immediate show is harmless. During frame traversal the cancel removes the target from showing and the replacement adds it back to the same Set. Its iterator visits the reinserted target, invoking the outer callback again and repeating within the same frame.
- evidence: read
- severity: high
- fix:
- size: function
- cause: Live Set iteration across callbacks that detach and reattach entries
- confidence: sure

## A coast with an explicit start under a hold subtracts the retained offset from its own value
- where: packages/animator/src/engine/offsetPhysics.ts:107 (place)
- scenario: Hold a scalar target, then cancel a spring with an explicit from that leaves a nonzero rest beside the hold. Start physics with to null, from 30 and nonzero velocity. With committed value 10 and beside offset 5, place subtracts 15, while the coast's onTick at line 202 adds only 10. It reports 25 at the start instead of the documented own starting value of 30. The beside offset still belongs to the prior animation and was never taken up by a destination commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: A coast uses the prospective destination-commit basis despite leaving beside in place
- confidence: sure

## Canceling from a retarget setter commits the old spring offset against the new destination
- where: packages/animator/src/engine/offsetPhysics.ts:266 (startOffsetPhysics.setTarget)
- scenario: Spring from 0 to 100 and advance until it shows 20. Retarget to 200 with a setter that stores the value and cancels the spring once, as in the setter-cancellation pattern in offsetPhysics.steer.test.ts. Cancellation commits the old offset of −80 relative to the just-stored 200, leaving 120. The cancellation should preserve the shown 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Setter runs before the destination shift is accounted for in cancellation
- confidence: sure

## An easing failure can strand the target during tween startup
- where: packages/animator/src/engine/offsetTween.ts:56 (startOffsetTween)
- scenario: Start a tween on a scalar target at 0 with from 5, to 10 and an easing callback that throws at zero. The nonzero rest causes createTweenVoices to cue a path even without a custom interpolator. joinPath evaluates moveAt(0) and throws synchronously after the tween attached the target, committed 10 and installed its behind entry. No animation registered to undo those changes, and another animator still sees the abandoned target as owned.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/tweenVoices.ts
- size: function
- cause: User easing runs after target mutation and before teardown ownership is registered
- confidence: sure

## A tween reports the unrounded destination on its last tick
- where: packages/animator/src/engine/offsetTween.ts:76 (startOffsetTween.end)
- scenario: Use the rounding setter from offsetTween.test.ts and tween to 10.4 with onTick. The tween's offset is measured from the stored destination 10, and the idle target also shows 10, but the last onTick reports 10.4. A target spring with the same setter reports the stored value on landing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Terminal callback uses the requested destination instead of the stored destination used by the voice
- confidence: sure

## Retargeting a spring can change the composition order of another live rotation
- where: packages/animator/src/engine/offsetPhysics.ts:274 (startOffsetPhysics.setTarget)
- scenario: On one ordinary rotation target, start spring A from its committed pose so it has only a move voice, then start additive spring B about a different axis. While both are moving, call A.setTarget with its current destination. The committed shift is identity, yet voices.move re-cues A's voice after B. On the next frame the offsets compose B⊗A instead of A⊗B, so resending the current destination causes a visible jump.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts, packages/animator/src/engine/codec.ts
- size: design
- cause: Re-cue changes a rotation voice's position in the shared ordered product
- confidence: sure

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetMath.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/parks.ts
packages/animator/src/engine/physicsAnimation.ts
<!-- done: 9 findings, files read: 7 -->
