## Canceling an outer rotation changes the next frame when another rotation is still running
- where: packages/animator/src/engine/offsets.ts:131 (commitOffset)
- scenario: Start two concurrent rotation tweens on one target so that the first has an X-axis offset A and the second has a Y-axis offset B. With committed orientation C the lane shows A ⊗ B ⊗ C. Cancel the first tween with the default commit behavior. Its offset goes immediately onto C, and after the lane next folds its remaining voices the result is B ⊗ A ⊗ C, which differs for ordinary noncommuting rotations. The cancel should preserve the orientation at interruption, then let the remaining animation continue.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/targetRead.ts
- size: design
- cause: committing an outer voice as an innermost offset
- confidence: sure

## A held rotation redirected into a coast inherits the wrong angular velocity
- where: packages/animator/src/engine/offsetMath.ts:313 (scaleVelocityBy)
- scenario: Take a rotation spring with a partially covering rotation hold, retarget it around a different axis while it has momentum, then call setTarget(null). velocityShowing uses scaleVelocityBy for the partially visible move. At a 90-degree X offset with body angular velocity along Y, the instantaneous body angular velocity of the half-angle offset has a Z component as well as a Y component because the axis itself is changing. The code assigns half the original body angular velocity, leaving the Z component out, so the coast changes direction at the handoff.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts
- size: function
- cause: scaling body velocity as if the rotation axis were fixed
- confidence: sure

## The final target tween callback reports the requested destination even when the setter stores a different value
- where: packages/animator/src/engine/offsetTween.ts:76 (end)
- scenario: A numeric target rounds values in set. Tween to 10.4. Intermediate onTick values approach the stored destination of 10, but the final onTick reports 10.4 while the target shows 10. The corresponding target spring hands onTick its stored destination.
- evidence: read
- severity: low
- size: line
- cause: final callback uses the raw option
- confidence: sure

## A spring canceled by its setter during retarget commits against the new destination
- where: packages/animator/src/engine/offsetPhysics.ts:266 (setTarget)
- scenario: A number spring is moving from 0 to 100 and currently displays 40. Call setTarget(200) with a setter that stores the value and synchronously cancels the spring, as the setter in offsetPhysics.steer.test.ts does for the coast transition. Cancellation still reads the old remaining move of −60 and absorbs it into the newly stored 200, leaving 140. The early return after the setter cannot correct this jump.
- evidence: read
- severity: medium
- size: function
- cause: cancellation sees the new destination with the old voices
- confidence: sure

## A throwing retarget setter can leave the old spring aimed at a destination it no longer owns
- where: packages/animator/src/engine/offsetPhysics.ts:266 (setTarget)
- scenario: A setter writes to a store and then notifies subscribers, one of which throws. Retarget a spring from 100 to 200 through that setter. The target now stores 200 but the live spring's destination and offsets still describe 100. The target jumps by 100, its onTick and target.read disagree even at rest, and the caller receives an error. Startup and cancellation have explicit setter failure handling, while this retarget has no reconciliation if the setter has already written.
- evidence: read
- severity: medium
- size: function
- cause: retarget updates the committed value before synchronizing its voices
- confidence: sure

## A replacement tween can build its documented one-time interpolator twice
- where: packages/animator/src/engine/offsetTween.ts:43 (startOffsetTween)
- scenario: Run a tween on a rounding numeric target and replace it under the same cancelKey when it displays 5.4. The replacement with an interpolator factory and no explicit from first builds a path from the predicted 5.4. Canceling the old tween commits 5 through the setter, so the replacement discards the path and builds the factory again from 5. The factory is documented to run once. If the second construction or its initial sample throws, the old tween has already been stopped despite the preflight.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/targetTypes.ts
- size: design
- cause: speculative factory invocation before a rounding commit
- confidence: sure

## An empty table lane survives natural completion while the animator sits idle
- where: packages/animator/src/engine/lanes.ts:234 (createLanes.leave) and packages/animator/src/engine/lanes.ts:242 (createLanes.frame)
- scenario: Animate rows of several temporary target tables with tweens that finish on the same last frame. Their voices leave after the lane pass. The animator goes idle, so the departed slots in gone and the empty table lanes in lanes stay reachable, along with the grouped table state and lane column buffers. Normal completion never calls sweep, and idle retirement needs later frames that do not arrive.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/frame.ts, packages/animator/src/engine/codec.ts
- size: function
- cause: lane cleanup depends on future frames
- confidence: sure

## Repeatedly requesting an existing callback-only coast prevents completion
- where: packages/animator/src/engine/physicsAnimation.ts:128 (startPhysics.setTarget)
- scenario: Start callback-only physics from 0 with no destination and velocity 50. Have onTick call handle.setTarget(null) while the input still has no destination, as the target-form steering test does. The codec treats null-to-null as a no-op, but setTarget increments steered every frame. The tick keeps bypassing completion after the coast has landed, so onDone never runs and the frame loop stays active.
- evidence: read
- severity: medium
- size: line
- cause: a no-op retarget increments the steering counter
- confidence: sure

## Starting a rotation tween and spring in the same turn reverses their composition on the first frame
- where: packages/animator/src/engine/offsetTween.ts:56 (startOffsetTween)
- scenario: On a quaternion target, start a default tween that leaves an X-axis offset A, then before a frame starts call spring on the same target with a destination that leaves a Y-axis offset B. The synchronous adjustments show A ⊗ B over the committed rotation. The spring cues immediately, while the tween cues in the next codec frame. That frame folds the voices in cue order B ⊗ A and clears the adjustments, so the target jumps even at zero elapsed time.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/codec.ts, packages/animator/src/engine/tweenVoices.ts, packages/animator/src/engine/springVoices.ts
- size: design
- cause: deferred tween cues reverse the synchronous offset order
- confidence: sure

## Letting a spring coast makes it jump if the target setter rounds
- where: packages/animator/src/engine/offsetPhysics.ts:248 (setTarget)
- scenario: Use the rounding numeric setter from the steering tests. With 10 committed and −4.4 remaining on the move, the target shows 5.6. Calling setTarget(null) absorbs the move, the setter stores 6, and settleMove drops the whole −4.4. The still-running coast immediately shows 6. It should carry the −0.4 residual so its handoff begins at 5.6.
- evidence: read
- severity: medium
- size: function
- cause: dropping the full move after the setter absorbed only its rounded share
- confidence: sure

## Quaternion velocity supplied in target coordinates is applied in offset coordinates
- where: packages/animator/src/engine/offsetPhysics.ts:175 (startOffsetPhysics) and packages/animator/src/engine/offsetPhysics.ts:283 (setVelocity)
- scenario: Coast from a target committed at a 90-degree X rotation and supply a quaternion derivative representing a turn around world Y. The initial offset is identity. The offset derivative needed there is the requested target derivative multiplied on the right by the inverse committed rotation, but the code forwards the input unchanged. The displayed derivative is then multiplied on the right by the committed rotation again, changing the direction. The same input conversion is missing when setVelocity updates the voice.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetMath.ts, packages/animator/src/engine/springVoices.ts
- size: function
- cause: treating a target derivative as a derivative of its left offset
- confidence: sure

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetMath.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/parks.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 11 findings, files read: 7 -->
