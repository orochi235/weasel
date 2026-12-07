## A spring's final tick can discard a new target or velocity
- where: packages/animator/src/engine/offsetPhysics.ts:157 (startOffsetPhysics), packages/animator/src/engine/physicsAnimation.ts:103 (startPhysics)
- scenario: Use the running spring's onTick to detect its exact destination and call setTarget with the next destination or setVelocity with a fresh push. The final onTick runs after the landing check and is followed by unconditional completion while the handle is still live. The new motion is stopped. On a target, setTarget has already committed the new destination, so the display can jump straight there.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: landing decision survives a steering write in the terminal callback
- confidence: sure

## The public spring interpolation callback is ignored
- where: packages/animator/src/engine/physicsAnimation.ts:96 (startPhysics)
- scenario: Call animator.spring with from: 0, to: 100 and interpolate: (a, b, u) => a + (b - a) * u * u. Intermediate onTick values use the raw spring coordinates instead of the specified curve. The spring API routes through startPhysics, which never reads interpolate.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts
- size: function
- cause: spring options forwarded to a runner that ignores interpolation
- confidence: sure

## A canceled callback spring retains departed lanes across cancelAll
- where: packages/animator/src/engine/lanes.ts:177 (createLanes)
- scenario: Repeatedly start a callback spring and call animator.cancelAll before its first frame, such as when rebuilding a preview in the same task. Each stop appends a slot to gone. cancelAll halts the frame loop, and only frame clears gone, so the long-lived animator retains every slot, its held buffer and its lane until a later frame even though it has no live animations.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: departed slot cleanup depends on a frame teardown can suppress
- confidence: sure

## Retargeting a spring after releasing a full hold jumps straight to the new destination
- where: packages/animator/src/engine/offsetPhysics.ts:185 (startOffsetPhysics.setTarget)
- scenario: Hold a scalar target fully at 10, start a spring to 100 underneath it, then release the hold with its default commit behavior while the spring is live. The release commits 10 and leaves this move with a kept factor of zero. Calling setTarget(200) commits 200 and puts the compensating offset on that same zero-kept move. The display jumps from 10 to 200 instead of springing from 10.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: design
- cause: fresh destination changes inherit released-hold coverage
- confidence: sure

## Retargeting consumes an offset that should stay visible above a hold
- where: packages/animator/src/engine/offsetPhysics.ts:181 (startOffsetPhysics.setTarget)
- scenario: Hold a scalar target fully at 0, start a tween with from: 5 and to: 0, and cancel it immediately. Its still-visible 5 is kept beside the hold. Start physics in coast mode without an explicit from, then immediately call setTarget(10). The retarget removes the beside 5 and includes it in a move that the full hold covers, so the display jumps from 5 to 0 even though the hold has not changed.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: beside offset shifted into the covered move
- confidence: sure

## An exception during deferred physics completion leaves a finished animation registered
- where: packages/animator/src/engine/offsetPhysics.ts:93 (startOffsetPhysics)
- scenario: Let a quiet coast with substantial velocity defer its landing check. Give it zero velocity through setVelocity and have onDone throw. When the next frame sees the coast has landed, the after-frame callback detaches it and calls onDone before removing its registration. The generic after-frame catch only logs the error. The stopped coast stays live until its old wake and can invoke onDone a second time.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: deferred retirement runs after throwing user code
- confidence: sure

## Callback physics accepts nonfinite coordinates and velocities
- where: packages/animator/src/engine/physicsAnimation.ts:43 (startPhysics)
- scenario: Pass to: Number.NaN to a scalar callback spring, or feed a nonfinite velocity calculated during an interaction to setVelocity. The shape check accepts these as numeric scalars and hands them to the solver. The corresponding target path rejects nonfinite axes up front. Callback physics should reject them before cueing or changing the voice.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: shape check without numeric finiteness validation
- confidence: sure

## A target tween reads custom path endpoints again after committing its destination
- where: packages/animator/src/engine/offsetTween.ts:51 (startOffsetTween)
- scenario: A custom interpolation callback can return a valid value on the first start sample and throw on the second, for example if it reads the next point from a one-shot source. The first sample succeeds before setup, then codec.path calls the same endpoint after the target is attached, its destination written, and its behind entry added. The exception escapes before registration and the target remains active with a committed destination and no handle to detach it.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/codecVoice.ts
- size: function
- cause: endpoint preflight result is discarded
- confidence: sure

## Sparse target arrays bypass axis validation
- where: packages/animator/src/engine/offsets.ts:10 (axesFor)
- scenario: Start a tween on a target initially holding [0, 0] and pass a two-element destination array populated only at index 1, for example while assembling an array from an incomplete input. The array conversion preserves the hole, the length matches, and every skips the missing coordinate. The tween accepts and commits the malformed destination and uses undefined in the offset calculation instead of refusing the missing axis.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: Array.every skips missing elements
- confidence: sure

## A target read exception can stop animation frames for other targets
- where: packages/animator/src/engine/offsets.ts:285 (createTargetBook.show)
- scenario: A target's get or custom axes.add succeeds at startup but throws on a later frame, such as when the backing object has been removed. readTarget is evaluated before entering the per-target show error handler. The exception escapes frame presentation before the frame loop requests its next tick, so unrelated animations can stop updating too.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: value evaluation sits outside the per-target fault handler
- confidence: sure

## A custom tween sample can put invalid coordinates on a target
- where: packages/animator/src/engine/offsetTween.ts:37 (startOffsetTween.offsetAt)
- scenario: Animate an array target with a custom interpolator that starts with a valid point but returns [x] instead of [x, y] for a later sample, or returns NaN when a path calculation goes out of range. The endpoints supplied in the options are checked, but each sampled result is directly converted and subtracted. Invalid coordinates reach the voice without going through the existing path fault handler, which only sees exceptions.
- evidence: read
- severity: medium
- fix: same as where
- size: line
- cause: sampled values bypass axis validation
- confidence: sure

## Quiet physics with a zero rest threshold cannot finish in reverse
- where: packages/animator/src/engine/offsetPhysics.ts:34 (restWaits.again)
- scenario: Start a target spring with restThreshold: 0 and no onTick, run it forward for at least one frame, then call handle.setTimeScale(-1). The forward tick deferred the spring to Infinity because it cannot settle at that threshold. The scheduler only re-enrolls a backward-playing deferred animation for ticks if its due time is finite, so this spring never executes the reverse completion branch when it reaches the start.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/schedule.ts
- size: line
- cause: an infinite forward wake suppresses reverse completion checks
- confidence: sure

## A target spring applies its rest threshold to its parts instead of the whole motion
- where: packages/animator/src/engine/offsetPhysics.ts:156 (startOffsetPhysics)
- scenario: Start a scalar spring with committed value 0.006, explicit from: 0.012, to: 0, zero velocity, and restThreshold: 0.01. The destination move and the explicit start offset are each 0.006, so both voices can land immediately despite the animation's 0.012 displacement exceeding the threshold. The equivalent callback spring tests the whole displacement and continues to move.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/springVoices.ts
- size: design
- cause: independent settling for additive spring components
- confidence: likely

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 13 findings, files read: 5 -->
