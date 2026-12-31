## Partial quaternion offsets carry the wrong velocity when their axis changes

- where: packages/animator/src/engine/offsetMath.ts:313 (scaleVelocityBy)
- scenario: Retarget a moving X-axis rotation toward a Y-axis rotation, partially cover the move with a hold, then switch the spring to a coast. The covered move is sampled as the quaternion power with the visible weight, but the coast inherits the original body angular velocity multiplied by that weight. For a 90° rotation whose axis is changing and a weight of 0.5, the derivative of the visible 45° rotation differs in both magnitude and direction. Switching to a coast should carry the derivative of the visible motion.
- evidence: read
- severity: medium
- size: function
- cause: scaled body angular velocity substituted for the derivative of quaternion power
- confidence: sure

## A target spring or tween can retain ownership after its destination read throws

- where: packages/animator/src/engine/offsetPhysics.ts:106 (place)
- scenario: A target's initial getter works, its setter writes the destination, and its getter throws when reading back that destination. The start throws before it registers a handle. The target is already attached, so it stays active and a second animator cannot take it over even after its getter recovers.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/offsetTween.ts
- size: function
- cause: post-attach read outside start cleanup
- confidence: sure

## Starting a target tween can leave an unregistered animation attached

- where: packages/animator/src/engine/offsetTween.ts:56 (startOffsetTween)
- scenario: Start a numeric tween from 5 to 10 on a target committed at 0, with a custom easing that throws at progress 0. The explicit start needs both a rest voice and a move voice. The rest path samples the move easing synchronously while joining, after the tween has committed 10, attached the target, and added its behind record. The call throws with no handle, and the target remains owned by that animator. A failed start should release its attachment and roll back its initial commit.
- evidence: read
- severity: medium
- size: function
- cause: synchronous voice creation outside start cleanup
- confidence: sure

## A target tween reports the requested endpoint when its setter stores a different value

- where: packages/animator/src/engine/offsetTween.ts:76 (startOffsetTween)
- scenario: Tween a numeric target with a rounding setter from 0 to 10.4. The setter commits 10, and ordinary onTick samples use 10 as their destination. The final onTick reports 10.4 while the target shows 10. The final sample should use the stored destination as the target spring does.
- evidence: read
- severity: low
- size: line
- cause: endpoint callback uses the original option
- confidence: sure

## Canceling the first of two concurrent rotations changes the displayed orientation

- where: packages/animator/src/engine/offsets.ts:131 (commitOffset)
- scenario: Let two tweens with different rotation axes run on one unheld target, with the first contributing rotation A and the second rotation B. At the last frame the cue order displays A ⊗ B ⊗ committed. Cancel the first tween with the default commit behavior. Its offset is applied directly to the committed value, so the surviving tween displays B ⊗ A ⊗ committed on the next frame. For nonparallel axes these are different orientations, even with negligible elapsed time.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsets.ts, packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/offsetTween.ts
- size: design
- cause: committing an outer rotation as an inner factor
- confidence: sure

## Replacing a target animation from its show callback can keep the frame from ending

- where: packages/animator/src/engine/offsets.ts:313 (createTargetBook)
- scenario: A target's show callback reacts to each frame by canceling the sole animation moving it and starting a replacement on the same target. The callback guards synchronous reentry during registration. Cancel removes the target from showing, and starting the replacement reinserts it. The live Set iterator visits the reinserted target in the same pass, so the callback repeats indefinitely and the frame never returns.
- evidence: read
- severity: medium
- size: function
- cause: iterating a live Set across user callbacks
- confidence: sure

## Steering a physics animation on its final reverse sample still ends it

- where: packages/animator/src/engine/physicsAnimation.ts:101 (startPhysics)
- scenario: Play a physics animation backward and use its final onTick to assign a new target and switch its handle to a positive time scale. The callback successfully updates the live voice, but the reverse endpoint branch immediately stops it and completes the handle. Forward landing honors steering from onTick.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts, packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: reverse completion bypasses the steering check
- confidence: sure

## A single-voice target spring still uses half the requested rest threshold

- where: packages/animator/src/engine/offsetPhysics.ts:88 (startVoices)
- scenario: Spring from a committed scalar 0 to 0.075 with zero initial velocity and restThreshold 0.1. There is only a move voice, and the entire animation is already inside the requested displacement and speed thresholds. The voice uses a threshold of 0.05, keeping the spring alive instead of settling on its first tick. The half-threshold budget also applies to a spring that only has a rest voice.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/springVoices.ts
- size: function
- cause: two-voice threshold budget applied to single-voice movement
- confidence: sure

## A slow rotational coast can stop before reaching its documented settling distance

- where: packages/animator/src/engine/offsetPhysics.ts:205 (startOffsetPhysics)
- scenario: Start a rotational coast at the identity with quaternion derivative [0.009, 0, 0, 0], mass 1, damping 0.1, and restThreshold 0.01. The initial derivative is below the threshold, but the coast would come to rest roughly 0.18 radians away. The first tick takes the speed-only shortcut and stops it immediately. The rotation-aware voice requires both low speed and proximity to its eventual resting orientation.
- evidence: read
- severity: low
- size: line
- cause: scalar coast shortcut applied to rotation blocks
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
