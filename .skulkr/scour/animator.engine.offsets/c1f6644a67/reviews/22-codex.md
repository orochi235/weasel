## Committing an outer rotation moves it inside a surviving rotation
- where: packages/animator/src/engine/offsets.ts:133 (commitOffset)
- scenario: Start overlapping target tweens on an unheld quaternion target with distinct keys. With an outer X rotation offset A and an inner Y rotation offset B both still visible, cancel A with the default commit behavior. Before cancel the display is A ⊗ B ⊗ committed. After the next frame it is B ⊗ A ⊗ committed. Cancel should preserve the displayed orientation at the stop.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/codec.ts
- size: design
- cause: committing a voice ignores its place in the ordered product
- confidence: sure

## A spring settling under a partial hold loses tangential speed when switched to a coast
- where: packages/animator/src/engine/offsetMath.ts:313 (scaleVelocityBy)
- scenario: On a quaternion target, retarget a moving spring about a different axis, so the movement quaternion's axis is changing. With a half-weight hold, call setTarget(null). The coast is seeded with half the original body angular velocity, but the derivative of the displayed half-angle quaternion depends on both the changing angle and the changing axis. For example, at a 90-degree rotation with a perpendicular changing axis, the magnitudes of the vector-part derivatives are proportional to sin(45°)/2 in the code and sin(22.5°) in the displayed rotation. The coast's initial speed and direction should match the displayed motion.
- evidence: read
- severity: medium
- size: function
- cause: quaternion power differentiated as scalar multiplication
- confidence: sure

## The final tween tick reports the requested destination instead of the stored one
- where: packages/animator/src/engine/offsetTween.ts:76 (end)
- scenario: Use the rounding setter from offsetTween.test.ts, tween a number to 10.4, and supply onTick. Intermediate ticks are based on the stored destination 10 and target.read() ends at 10, but the final tick reports 10.4. Target physics already reports the stored destination at landing.
- evidence: read
- severity: low
- size: line
- cause: terminal callback bypasses the stored destination
- confidence: sure

## A split tween can throw during setup and leave its target permanently attached
- where: packages/animator/src/engine/offsetTween.ts:54 (startOffsetTween)
- scenario: Tween a target committed at 0 with from: 5, to: 10, and a custom easing that throws at progress 0. With no custom interpolator the start does not evaluate easing before attachment. It commits 10 and adds a behind entry, then constructing the rest path calls the easing synchronously through joinPath. The throw escapes before registration, so cancelAll has no animation to detach and another animator still sees the target as owned. Failed setup should release its attachment and any partially created state.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/tweenVoices.ts
- size: function
- cause: fallible voice construction occurs after attachment without rollback
- confidence: sure

## Canceling an outer quaternion voice leaves the wrong reading until the next frame
- where: packages/animator/src/engine/offsets.ts:35 (bump)
- scenario: On an unheld quaternion target with live offsets A ⊗ B about different axes, cancel outer voice A with commit: false after a frame. The cached lane product stays A ⊗ B and bump appends A⁻¹ to adjust. A synchronous target.read() gives A ⊗ B ⊗ A⁻¹ over the committed value, while the next lane read gives B. Canceling without commit should remove A immediately and keep B unchanged.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/springVoices.ts, packages/animator/src/engine/tweenVoices.ts, packages/animator/src/engine/lanes.ts
- size: design
- cause: an inverse appended to a cached product only removes its innermost factor
- confidence: sure

## Empty table lanes retain their tables when the last animations finish
- where: packages/animator/src/engine/lanes.ts:242 (createLanes.frame)
- scenario: Run a batch of target table tweens that all finish in the same frame, then drop the tables while keeping the animator alive. The frame reads the lanes before completing the tweens. depart removes their slots but the lanes map still holds the groups as keys, and gone also retains departed readers. The scheduler stops when the last animation finishes, so neither the next-frame cleanup nor the second empty-frame retirement runs. The idle animator should release the tables without requiring a later animation or an explicit cancelAll.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/frame.ts, packages/animator/src/engine/codec.ts
- size: function
- cause: empty-lane cleanup depends on frames after natural completion
- confidence: sure

## Replacing an animation from its target's show callback makes the frame show the target again
- where: packages/animator/src/engine/offsets.ts:313 (createTargetBook.show)
- scenario: In a moving target's show callback, respond to a value crossing a threshold by starting a new tween with the same cancel key. Interrupting the sole animation deletes the target from showing, then attaching the replacement inserts it at the end of the same Set. Registration calls showNow for the replacement. When the original callback returns, the live Set iterator visits the target again. The expected calls are the frame's show and the replacement's initial show, with no extra frame show.
- evidence: read
- severity: low
- size: function
- cause: frame iterates a live Set whose callbacks can remove and reinsert the current element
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
