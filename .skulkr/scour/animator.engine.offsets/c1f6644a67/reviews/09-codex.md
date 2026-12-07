## Retargeting from the final spring tick drops the new destination
- where: packages/animator/src/engine/offsetPhysics.ts:157 (startOffsetPhysics)
- scenario: An onTick callback steers a spring from 10 to 20 when it receives the exact arrival value 10. setTarget commits 20 and cues a fresh offset, but the old tick then calls finish, drops that offset, and reports completion. The target jumps to 20 without animating there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: completion uses a rest decision made before a steering callback
- confidence: sure

## The standalone spring can finish immediately after its final callback retargets it
- where: packages/animator/src/engine/physicsAnimation.ts:103 (startPhysics)
- scenario: In the exact-arrival onTick for a spring toward 10, call setTarget(20). The new destination is handed to the codec, then end immediately stops that same voice and calls onDone. The handle should keep running toward 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final callback can invalidate the completion decision
- confidence: sure

## Target springs can settle outside their configured threshold
- where: packages/animator/src/engine/offsetPhysics.ts:62 (startVoices)
- scenario: Start from -0.09 toward 0.09 with committed value 0 and restThreshold 0.1. Both voices start at -0.09 with zero velocity and independently satisfy the 0.1 threshold. Their total offset is -0.18, so the spring can snap straight to its destination while it is still farther away than the requested threshold.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: design
- cause: each additive voice applies the full rest threshold independently
- confidence: sure

## The standalone spring drops the public interpolate option
- where: packages/animator/src/engine/physicsAnimation.ts:96 (startPhysics)
- scenario: Call animator.spring with numeric endpoints and an interpolate callback that holds the initial value until progress crosses one half. The callback is never called and onTick receives the directly solved numbers. SpringOptions exposes interpolate and the public spring entry point forwards it here.
- evidence: read
- severity: medium
- fix: packages/animator/src/types.ts
- size: function
- cause: spring samples go directly from the numeric solver to onTick
- confidence: sure

## A custom target tween can strand ownership when its initial sample throws on the second read
- where: packages/animator/src/engine/offsetTween.ts:51 (startOffsetTween)
- scenario: An interpolator returns a finite value on its first invocation and throws on its second. The first invocation preflights progress 0, then the target is attached, its destination is committed, and a behind entry is installed. codec.path invokes progress 0 again and throws. No registered handle can undo the attachment, and another animator subsequently rejects the target as owned.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codecVoice.ts
- size: function
- cause: user-supplied endpoint sampling repeats after committing target state
- confidence: sure

## Invalid target tween paths cancel the animation they were supposed to replace
- where: packages/animator/src/engine/offsetTween.ts:24 (startOffsetTween)
- scenario: Start a tween under key k, then request a replacement under k whose interpolator factory throws. The existing tween is canceled before the replacement preflight invokes the factory. The failed replacement should leave the existing tween running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation precedes interpolator validation
- confidence: sure

## Short samples from a custom tween path produce NaN target axes
- where: packages/animator/src/engine/offsetTween.ts:37 (startOffsetTween)
- scenario: Animate a number array from [0, 0] to [10, 10] and have the custom interpolator return [5] on a middle frame. The array satisfies the public number[] type, but its axis count is wrong for this target. The offset reaches the two-axis mixer without validation and readback can produce NaN on the missing axis. A mismatched path sample should fault the tween.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: path sampling bypasses target-axis validation
- confidence: likely

## Canceled lane slots accumulate when cancelAll prevents the next frame
- where: packages/animator/src/engine/lanes.ts:177 (createLanes.leave)
- scenario: Repeatedly start an animation on a fresh target and call cancelAll synchronously before the requested frame. Each final voice removal appends a slot to gone, and cancelAll halts the frame that would clear it. The same long-lived animator retains every departed slot and its target key even while it reports no live animations.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: retired slot cleanup depends on a future frame
- confidence: sure

## Detached target states accumulate in the adjustment queue across cancelAll
- where: packages/animator/src/engine/offsets.ts:194 (createTargetBook)
- scenario: Repeatedly start a target tween and call cancelAll before a frame runs, even on the same target. Startup enqueues an adjustment, detach resets stale without removing that entry, and cancelAll shows and halts without calling settle. The adjustment queue grows once per cycle and can retain caller objects for otherwise unreachable targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detach clears the dirty flag without unlinking its queued state
- confidence: sure

## A throwing table show callback stops unrelated animations from receiving frames
- where: packages/animator/src/engine/offsets.ts:289 (createTargetBook.show)
- scenario: Run a target-table animation alongside a regular spring and throw from the table's show callback. The exception escapes targets.show outside the frame's guarded block and skips the next frame request, so the regular spring can remain active and frozen. Individual targets whose show callback throws are handled inside the target book.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/frame.ts
- size: function
- cause: unguarded table callbacks interrupt frame scheduling
- confidence: sure

## A quiet indefinite spring cannot finish by rewinding
- where: packages/animator/src/engine/offsetPhysics.ts:34 (restWaits.again)
- scenario: Start a target spring with restThreshold: 0 and no onTick, advance it until its first tick defers it, then reverse playback. landsIn returns Infinity for zero threshold, and the scheduler only moves finite-due animations back into its tick set on reversal. The codec rewinds but the completion branch is never called, so the handle stays active. Adding onTick keeps the spring in the tick set and lets it complete when rewound.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/schedule.ts
- size: line
- cause: infinite forward rest deadline suppresses backward completion
- confidence: sure

## A quiet spring can call onDone twice after its first call throws
- where: packages/animator/src/engine/offsetPhysics.ts:93 (startOffsetPhysics)
- scenario: Let a quiet spring defer to its predicted rest time, then retarget it early to its current position and set its velocity to zero so it lands before that deadline. If onDone throws from the after-frame landing callback, ctx.finish is skipped. The frame logs the throw but leaves the handle registered. At its old deadline the tick sees the stopped voices as landed and invokes onDone again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: after-frame completion is skipped when the user callback throws
- confidence: sure

## Sparse target inputs bypass finite-axis validation
- where: packages/animator/src/engine/offsets.ts:10 (axesFor)
- scenario: Pass new Array<number>(2) as the destination of a two-axis numeric-array target. The returned array has the expected length, but every skips its two holes and no error is raised. The destination is committed with missing axes and arithmetic reads undefined from them. The finite-axis guard should reject this input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Array.every does not visit holes
- confidence: sure

## Standalone physics accepts non-finite coordinates and velocities
- where: packages/animator/src/engine/physicsAnimation.ts:45 (startPhysics.checkShape)
- scenario: Pass Infinity as the initial velocity of numeric physics, or supply NaN to setTarget. A non-finite number has the same shape as a finite number, so the value reaches the spring solver and can poison its samples and rest detection. The same inputs on a numeric target fail validation before they reach the solver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standalone validation checks shape without checking finiteness
- confidence: sure

## A target tween loses its explicit from offset on held axes when from equals to
- where: packages/animator/src/engine/offsets.ts:83 (shareBehind)
- scenario: Hold a numeric target at 100 with committed value 0, then tween it from 10 to 10. The destination moves the committed value by 10 and the explicit from adds 10 above the hold at the start. The two offsets cancel before the hold is applied, so shareBehind records zero and the held target shows 100 throughout. The documented explicit from offset should start at 10 above the hold and decay to zero.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsetTween.ts
- size: design
- cause: a ratio cannot represent two nonzero offsets whose sum is zero
- confidence: sure

## Retargeting can create an unowned spring voice when the setter cancels the handle
- where: packages/animator/src/engine/offsetPhysics.ts:182 (startOffsetPhysics.setTarget)
- scenario: Give a target a setter that writes the value and cancels its current handle when an application boundary is reached. Start a coast and retarget it to that boundary. The setter cancels the coast, stops its voices, and detaches the target. setTarget then resumes after the setter, recues the coast as a spring and adds a move voice. No registered animation owns the new voices, so later cancellation cannot remove them.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: setter can end the animation before setTarget recues it
- confidence: sure

## A throwing target getter bypasses the frame's target fault handling
- where: packages/animator/src/engine/offsets.ts:285 (createTargetBook.show)
- scenario: A moving target's getter starts throwing after its backing object is disposed. Keep a second unrelated tween running. Evaluating readTarget throws before shown can handle the failure, and frame.tick has no catch around targets.show. The failed target remains registered and the next frame for the unrelated tween is never requested.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/frame.ts
- size: function
- cause: value sampling happens outside the target callback guard
- confidence: sure

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 17 findings, files read: 5 -->
