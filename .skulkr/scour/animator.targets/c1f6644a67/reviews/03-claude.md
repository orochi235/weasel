## A coast or a hold on a trim target paints nothing while it runs: `painted` waits for a commit those never make at start
- where: packages/animator/src/trimRegistry.ts:162 (edgeOf), packages/animator/src/trimRegistry.ts:73 (has)
- scenario: `animator.decay({ target: trims.target(id, 'end'), velocity: -2 })` or `animator.hold({ target: trims.target(id, 'end'), value: 0.4 })` on a node with no `set` override. A coast commits only when it stops, and a hold only at release (`offsetPhysics.ts:114` commits only when `to != null`; `leaveHold` commits on release). Until then `painted` stays false, so `edgeOf` returns `undefined`, `resolve` returns `undefined`, `has` is false, and the stroke's authored trim paints every frame. Then the value jumps in when the animation ends. With a `set` override on the edge, `edgeOf` returns the bare `set` value and drops the coast's travel. It should paint `target.read()` (over a `set`, the travel) while the target is active.
- evidence: read
- severity: medium
- fix: packages/animator/src/trimRegistry.ts
- size: function
- cause: paint gate keyed on "has committed" rather than "has committed or is active"
- confidence: likely

## Dropping `clock` mid-animation leaves the animator with no frame loop: running animations freeze
- where: packages/animator/src/useAnimator.ts:105 (clock effect)
- scenario: animations are running on `opts.clock`. Frames come from `handle.onFrame`, and every `requestFrame` made inside `follow` is suppressed by `followingRef`, so the animator's own rAF loop is idle. The host then re-renders without `clock`. The effect's cleanup unsubscribes `onFrame`, and the new run calls `core.resumed()`, which requests a frame only if `handoffs.any()` (`engine/core.ts:162`). Nothing asks the visible-rAF loop for a frame, so every running tween or spring stands still until some unrelated call (a new animation) requests one. It should go on under the animator's own loop.
- evidence: read
- severity: medium
- fix: packages/animator/src/useAnimator.ts
- size: line
- cause: no frame requested when switching from a clock back to own rAF
- confidence: likely

## `TargetDecayOptions.friction` documents (0, 1) while `DecayOptions` documents (0, 1]: the two docs disagree, and only the code shows why
- where: packages/animator/src/targetTypes.ts:150 (TargetDecayOptions.friction), packages/animator/src/types.ts:165 (DecayOptions.friction)
- scenario: `engine/decay.ts:7-8` accepts 1 for the `onTick` form and throws a RangeError for a target form at 1. Both docs match that, but neither says the target form throws at 1 or why. A caller who copies `friction: 1` from the `onTick` form onto a target gets a throw. Low: the doc for the target form is technically right.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTypes.ts
- size: line
- cause: doc omission
- confidence: sure

## Files read
packages/animator/src/target.ts
packages/animator/src/targetTable.ts
packages/animator/src/targetTypes.ts
packages/animator/src/trimRegistry.ts
packages/animator/src/types.ts
packages/animator/src/useAnimator.ts
packages/animator/src/useAnimatorOptions.ts

<!-- done: 3 findings, files read: 7 -->
