## Retargeting a spring after a committed hold release jumps on screen
- where: packages/animator/src/engine/offsetPhysics.ts:186 (startOffsetPhysics / setTarget)
- scenario: Start a spring from 0 to 100 under a full hold at 50, then release the hold with its default commit. The committed value becomes 50 and the existing spring move is fully dimmed. Retarget to 150. The code commits 150 and adds the compensating -100 to the same dimmed voice, so the target immediately shows 150 instead of continuing smoothly from 50.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: design
- cause: new destination shift inherits attenuation from an earlier hold release
- confidence: sure

## Target tween can strand target ownership when a custom interpolator throws during setup
- where: packages/animator/src/engine/offsetTween.ts:51 (startOffsetTween)
- scenario: Supply an interpolator that permits the initial endpoint read and throws if called again before the first frame, for example because it consumes a one-shot setup input. The preflight invokes it at zero successfully, then codec.path invokes it again after the destination has been committed, the target attached, and its behind entry installed. The second throw escapes before registration, leaving no handle to clean up the target. A different animator subsequently rejects the target as already owned.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codecVoice.ts
- size: function
- cause: path endpoints are re-evaluated after target mutation
- confidence: sure


## Canceling all animations can retain every stopped lane slot indefinitely
- where: packages/animator/src/engine/lanes.ts:177 (createLanes / leave)
- scenario: Keep an animator alive and repeatedly start a target spring and call cancelAll before the next frame, as can happen when repeatedly rebuilding a preview. Every last-voice removal appends its slot to gone. cancelAll halts the frame, and only lanes.frame drains gone, so the stopped slots, their targets, and their lane references accumulate until a frame finally runs.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/animatorApi.ts
- size: function
- cause: departed-reader cleanup relies on a frame that teardown cancels
- confidence: sure

## A tween drops the destination move on axes where its explicit start equals its end
- where: packages/animator/src/engine/offsets.ts:83 (shareBehind)
- scenario: Start with a committed scalar of 0 and a full hold at 50. Tween to 100 with explicit from 99.9. The initial display is 149.9 because the hold hides the committed move and the explicit start contributes 99.9 on top. Set from to exactly 100 and the display instead starts at 50. The zero total offset consists of a -100 destination move under the hold and a +100 explicit-from offset over it, which still have different visibility.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts
- size: design
- cause: a single voice cannot represent two canceling offsets that receive different hold weights
- confidence: sure

## A throwing target getter or axis decoder can halt the frame for every animation
- where: packages/animator/src/engine/offsets.ts:285 (createTargetBook / show)
- scenario: Start two animations, one with a target show callback and a getter that later throws when its backing object is disposed. The getter runs while evaluating readTarget before the guarded shown function is entered. The exception escapes the frame after the frame's guarded tick phase and before it requests the next frame, so the unrelated animation can stop progressing too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target value evaluated outside the show error handler
- confidence: sure

## A throwing target-table show callback can halt unrelated animations
- where: packages/animator/src/engine/offsets.ts:288 (createTargetBook / show)
- scenario: Animate a target table row while another animation runs. If the table's configured show callback throws, t.fill propagates the exception out of the display pass. Remaining tables and publishers are skipped, and the frame does not reach its next-frame request. A scalar target's show callback throwing is already handled without stopping unrelated animations.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: table display callbacks bypass the per-target error guard
- confidence: sure

## A quiet target physics run can remain registered after its completion callback throws
- where: packages/animator/src/engine/offsetPhysics.ts:93 (startOffsetPhysics / restWaits completion)
- scenario: Start a target coast without onTick, with a slow decay and an onDone callback that throws. Once it is deferred until its predicted end, call setVelocity(0). The post-frame rest check lands it early and finish removes its voices and reports the end. The throw skips ctx.finish, and the generic after-frame callback handler only logs it. The ended animation stays active until its previous due time and can invoke onDone again.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: completion callback can bypass removal from the animation table
- confidence: sure

## Callback-driven springs ignore their custom interpolation option
- where: packages/animator/src/engine/physicsAnimation.ts:96 (startPhysics)
- scenario: Call spring with numeric endpoints and an interpolate function that quantizes intermediate values, or use the stagger spring path that forwards a custom interpolate. The physics ticks always decode the raw spring axes and never invoke the supplied function, so callers see unquantized values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spring overload's interpolate option is dropped by the shared physics runner
- confidence: sure

## A landing spring calls onTick twice in one frame
- where: packages/animator/src/engine/physicsAnimation.ts:103 (startPhysics / tick)
- scenario: Start a spring with a destination and let it settle. The landing frame calls onTick with the sampled value and again with the exact destination. A caller appending one sample per frame gets two samples for that frame. The target form does the same despite documenting delivery of one value each frame.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: sampled value and terminal destination are both delivered on the landing frame
- confidence: sure

## A spring discards retargeting requested from its final onTick
- where: packages/animator/src/engine/offsetPhysics.ts:158 (startOffsetPhysics / tick)
- scenario: Use onTick to advance a spring through waypoints by calling setTarget(200) when it receives the exact terminal sample for waypoint 100. On that terminal callback the handle still accepts setTarget and commits 200, then the old completion branch immediately stops its newly directed voices. The target snaps to 200 instead of animating there. The callback-only physics runner also stops any new motion requested by its terminal onTick.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: function
- cause: completion checks registration but not whether callbacks changed the motion
- confidence: sure

## A sparse axis vector passes the target's finite-value check
- where: packages/animator/src/engine/offsets.ts:10 (axesFor)
- scenario: Give a two-axis target a tween destination of `[10, ,]` through its array representation. The length is two, but every skips the missing second element. The code accepts and commits the destination, and subtracting that missing destination axis from a defined start produces NaN instead of rejecting the malformed value at setup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array iteration skips missing axes
- confidence: sure

## A target coast that settles by its first sampled frame skips onTick
- where: packages/animator/src/engine/offsetPhysics.ts:151 (startOffsetPhysics / tick)
- scenario: Start a target coast with velocity well above its rest threshold, then drive the animator with an outside clock whose first advancing frame is beyond the coast's natural settling time. The coast travels and commits a new position, but the first-tick branch completes without giving onTick that position. The fast path is intended for a coast that starts too slowly to move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first observed rest is mistaken for initial rest
- confidence: sure

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 12 findings, files read: 5 -->
