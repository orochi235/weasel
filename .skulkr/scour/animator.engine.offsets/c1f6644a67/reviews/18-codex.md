## Canceling one of two overlapping rotation tweens changes the displayed orientation
- where: packages/animator/src/engine/offsets.ts:131 (commitOffset)
- scenario: Start a quaternion tween, advance it partway, then start a second tween about a different axis on the same target with overlap enabled. Advance until both have nonidentity offsets A and B. Before cancellation the orientation is A ⊗ B ⊗ committed. Cancel the earlier tween with commit and advance another frame. Its cancellation writes A ⊗ committed, so the surviving voice shows B ⊗ A ⊗ committed. The visible orientation should carry on from where it was when the first tween stopped.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/targetRead.ts
- size: design
- cause: folding a rotation into the base moves it past surviving noncommuting offsets
- confidence: sure

## Scaling a rotation offset gives the wrong velocity when its axis is changing
- where: packages/animator/src/engine/offsetMath.ts:313 (scaleVelocityBy)
- scenario: Run a quaternion spring under a half-weight hold, retarget it about another axis while moving, then call setTarget(null). Retargeting composes the new destination shift into the move and preserves its tangent, so the move's axis can change as it plays. For a 90-degree X offset with a tangent pointing along Y in quaternion coordinates, the derivative of the half-angle offset stays along Y and has magnitude sin(π/8)/sin(π/4) times the original. The helper instead scales body angular velocity by one half and reapplies it at the half-angle quaternion, introducing a Z component. The coast should inherit the actual derivative of the displayed motion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: using fixed-axis angular velocity scaling for the derivative of a changing-axis rotation
- confidence: sure

## A rotation tween can swap places with a spring on its first frame
- where: packages/animator/src/engine/offsetTween.ts:56 (startOffsetTween)
- scenario: On a quaternion target, start a default-from tween to a 90-degree X rotation, then start a spring to a 90-degree Y rotation before the first frame. Each start compensates for its commit, so the immediate read is still the original orientation. The tween's move only queues its cue, while the spring cues its move immediately. The first frame cues the tween after the spring and folds the two offsets in reverse order. Even a frame with effectively zero elapsed time can show a different orientation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/tweenVoices.ts, packages/animator/src/engine/codec.ts, packages/animator/src/engine/codecVoice.ts
- size: design
- cause: immediate and deferred voice cues do not preserve start order on a rotation subject
- confidence: sure

## Interruption preview includes a write that an overwritten target will discard
- where: packages/animator/src/engine/offsets.ts:121 (stoppedAt)
- scenario: Tween a scalar target from 0 to 100 under a cancel key. Halfway through, an external writer sets it to 200 and the target's documented overwritten callback reports true. Start a new tween with the same key, no from, and an interpolator factory. The preflight calls the factory with 150 by adding the old tween's remaining offset to 200. Actual cancellation leaves 200 alone, so the factory is called again with 200 after the old tween is already stopped. The factory should be built once from the actual predicted start when the overwrite status is stable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the stop preview bypasses the commit path's discard predicate
- confidence: sure

## Custom tween samples bypass unit-quaternion validation
- where: packages/animator/src/engine/offsetTween.ts:57 (startOffsetTween)
- scenario: Supply a custom componentwise linear interpolator between [0, 0, 0, 1] and [0, 0, 0, -1] on a rotation target. Both endpoints pass axesFor, but the midpoint is the zero quaternion. The custom path checks only width and finiteness, and onTick composes its raw sample into the destination, handing the caller a zero quaternion. The invalid sample should be rejected through the same fault path as a sample with a wrong axis count.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/tweenPath.ts
- size: function
- cause: path sampling uses only numeric shape validation
- confidence: sure

## A failed read after committing a destination leaves the target owned
- where: packages/animator/src/engine/offsetTween.ts:49 (startOffsetTween)
- scenario: Start a tween on a target whose getter succeeds for its existing value, but throws while reading back the newly committed value. For example, a target backed by a synchronously replaced external record can become unavailable during its setter's notification. The exception escapes after attach and before registration, so no handle exists to detach the target and a different animator is refused ownership. The same gap exists in the target spring's place helper. A failed start should release its attachment.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: only the setter is covered by failed-start cleanup
- confidence: sure

## A start inside show can publish a shared batch before all its targets are shown
- where: packages/animator/src/engine/offsets.ts:328 (createTargetBook.showNow)
- scenario: Targets A and B share a publish callback. During a frame A is shown, then B's show starts an animation on C with the same publisher. Registration calls showNow(C), which flushes A and C before B's show returns. B is then queued and the outer frame publishes again. The documented shared publisher should run once after all three show calls have completed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reentrant immediate show drains the outer frame's pending publishes
- confidence: sure

## A rejected retarget can keep a settled spring running forever
- where: packages/animator/src/engine/physicsAnimation.ts:130 (startPhysics.setTarget)
- scenario: Run a callback spring over two coordinates. When onTick receives its destination, have it try to retarget to a newly selected point from a number-array data source. If the point has one coordinate, the call throws and the callback catches it to keep the current animation. The failed call already incremented steered, so the landing tick skips completion. Each later landing tick repeats the same sequence and onDone never runs. A rejected write should leave the settled spring eligible to complete.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: steering is recorded before shape validation
- confidence: sure

## Files read

packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetMath.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/parks.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 8 findings, files read: 7 -->
