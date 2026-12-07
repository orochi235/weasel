## Retargeting a spring can hide an offset that was visible above a hold
- where: packages/animator/src/engine/offsetPhysics.ts:181 (startOffsetPhysics)
- scenario: Fully hold a target at 70 with a committed value of 10. Cancel an explicit-from tween once it has 10 units left on top of the hold, then retarget a spring on that target. The visible value jumps from 80 to 70 because retargeting clears the beside offset and adds it to the spring voice that the hold covers. The 10 should continue to show on top and decay, as it does when starting a new spring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retargeting treats the beside offset as committed movement
- confidence: sure

## A held tween jumps when its explicit start equals its new destination
- where: packages/animator/src/engine/offsets.ts:83 (shareBehind)
- scenario: Fully hold a target at 70 with a committed value of 10, then start a tween with `from: 50, to: 50`. The committed move of -40 should go behind the hold and the explicit start's +40 should show above it, as with a spring given the same values. The tween has a zero net start offset, so its share is set to zero and the target shows 70 instead of 110.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts
- size: design
- cause: a ratio cannot separate two nonzero offsets that sum to zero
- confidence: sure

## A custom tween can commit its destination and strand the target if an endpoint throws on its second read
- where: packages/animator/src/engine/offsetTween.ts:50 (startOffsetTween)
- scenario: Start a custom tween whose interpolation at progress zero succeeds once and throws on its next call, for example because the first sample consumes a one-shot resource. The preflight passes, the target attaches and commits the destination, and codec.path samples zero again and throws before registration. The unowned animation cannot be canceled and the target remains attached. The endpoint should be read once or startup should unwind.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codecVoice.ts
- size: function
- cause: repeated endpoint sampling after target attachment
- confidence: sure

## A released hold still suppresses a spring's later destinations
- where: packages/animator/src/engine/offsetPhysics.ts:185 (startOffsetPhysics)
- scenario: Start a spring under a full hold, then commit the hold's release while the spring is running. The hold leaves the spring's existing movement with a kept multiplier of zero. Now call setTarget(90) while the animation is still running. The committed value jumps straight to 90 because the fresh compensating offset is added to the same fully suppressed move. The released hold should affect the old movement only.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: design
- cause: new destination shifts inherit the previous move's hold attenuation
- confidence: sure

## A target setter can cancel a retarget and leave a spring voice running without a handle
- where: packages/animator/src/engine/offsetPhysics.ts:182 (startOffsetPhysics)
- scenario: Use a target setter that synchronously notifies subscribers, and have a one-shot subscriber cancel the physics handle when setTarget writes its new destination. Cancellation stops both voices and detaches the target. When the setter returns, setTarget continues and cues a new move on the detached target, even though the animation is gone. Cancellation should leave no voice behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retargeting resumes after a reentrant setter without checking liveness
- confidence: sure

## Separately wrapping the spring's start and committed move creates a near-full-turn offset above a hold
- where: packages/animator/src/engine/offsetPhysics.ts:61 (startVoices)
- scenario: On an angle axis whose committed value is 179 degrees, fully hold the angle at 90 degrees and start a spring with an explicit start of -179 degrees and destination 0, supplied in radians. The hold covers the committed move and the visible start offset should take the two-degree short path. The spring subtracts +179 from -179 to make the top offset, so it instead animates almost a full turn on top of the hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: difference of independently wrapped angle offsets is not wrapped
- confidence: sure

## A quiet target physics animation can call onDone twice after it throws
- where: packages/animator/src/engine/offsetPhysics.ts:93 (startOffsetPhysics)
- scenario: Start target physics without onTick, then call setVelocity(0) on an already-moving coast so the after-frame landing check finishes it. If onDone throws, finish has stopped the voices and reported the end but the following ctx.finish never runs. The frame logs the exception and the entry survives, so its next due tick sees no moving voices and calls onDone again. The completed entry should be removed even if its callback throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: after-frame removal runs only when completion callbacks return
- confidence: sure

## Retargeting from the terminal physics callback discards the new destination
- where: packages/animator/src/engine/physicsAnimation.ts:103 (startPhysics)
- scenario: In onTick, call setTarget(200) when the spring emits its terminal value of 100. The handle accepts the retarget and updates the codec, then the same tick unconditionally stops the voice and completes. On target physics the same sequence commits 200 and drops its compensating offset, jumping directly to 200. A successful mid-flight retarget from the callback should keep running.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: completion does not recheck whether the terminal callback redirected the animation
- confidence: sure

## Spring ignores the interpolate option accepted by its public API
- where: packages/animator/src/engine/physicsAnimation.ts:96 (startPhysics)
- scenario: Pass matching numeric from and to values and a SpringOptions interpolate callback that bends the path, directly or through stagger.spring. The callback is never called and onTick reports the ordinary simulated axes instead. The declared option should control the reported interpolation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts
- size: function
- cause: the spring dispatch reuses PhysicsOptions without forwarding interpolation behavior
- confidence: sure

## Repeated cancellation without a frame retains every departed lane slot
- where: packages/animator/src/engine/lanes.ts:177 (createLanes.leave)
- scenario: Repeatedly start a tween on a fresh table and call cancelAll before the first frame, such as a batch of previews invalidated synchronously. cancelAll halts the requested frame. The gone array still retains each departed slot and its subject, and the lane map retains each distinct table group. The same sequence can repeat indefinitely without a frame to release those references.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: departed subjects and empty lanes are reclaimed only by frame processing
- confidence: sure

## cancelAll leaves the target book holding detached targets indefinitely
- where: packages/animator/src/engine/offsets.ts:194 (createTargetBook)
- scenario: Repeatedly start a tween on a new target and call cancelAll synchronously before the first frame. Starting the tween queues the target in adjusted. Detach resets its stale flag but leaves the strong reference in adjusted, and cancelAll shows the targets and halts the frame that would clear adjusted. Keeping the animator alive retains every target created by this sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detach leaves entries in the frame-only adjustment queue
- confidence: sure

## A throwing target read stops the frame loop for other animations
- where: packages/animator/src/engine/offsets.ts:285 (createTargetBook.show)
- scenario: Start two animations on different targets, then have one target's getter throw after its backing model is removed. The getter throws during readTarget before entering the guard around show. The exception escapes the frame's show pass and bypasses the next-frame request, so the unaffected animation stalls. A read failure should retire the affected target and allow the other animation to continue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target reads are evaluated outside the per-target error guard
- confidence: sure

## A malformed custom tween sample can put NaN into a target
- where: packages/animator/src/engine/offsetTween.ts:37 (startOffsetTween)
- scenario: Tween a two-axis array target with a custom interpolator that returns both coordinates at the endpoints but only the first coordinate in between. This is type-correct for number[] and can happen when a path omits a stationary coordinate. The intermediate sample is sent to the codec without checking its width, leaving the second axis without a numeric offset. It should be rejected through the tween's existing fault handling instead of reaching the target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: custom path samples bypass the finite-axis and width checks
- confidence: likely

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 13 findings, files read: 5 -->
