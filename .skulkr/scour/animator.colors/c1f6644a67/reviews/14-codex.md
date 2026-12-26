## A registry subscriber can miss canceling a cycle with cancelAll
- where: packages/animator/src/colorCycle.ts:102 (cycleVertexColors)
- scenario: Subscribe to color overrides and call animator.cancelAll() when a cycle's fill override appears. The notification runs before the cycle registers its keep-alive, so cancelAll sees no cycle and the call installs a running entry afterward. Canceling the animator from that notification should end the cycle and clear its override.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override published before cancellation is registered
- confidence: sure

## Canceling a color cycle also erases an earlier animation's retained colors
- where: packages/animator/src/colorCycle.ts:91 (cycleVertexColors)
- scenario: Cancel a halfway fill tween so its sample stays painted, then put a cycle on that fill and cancel the cycle. The cycle calls registry.clear, which also removes the tween's resting target, and the painter jumps to its base colors. Removing the cycle should expose the colors the tween was holding.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: cycle cleanup uses a clear operation that drops both layers
- confidence: sure

## A stagger reads the wrong anchor colors when an interpolator reuses its output buffer
- where: packages/animator/src/colorHelpers.ts:215 (staggerVertexColors)
- scenario: Use three anchors with origin 1, delay 20 ms and anchor duration 100 ms. At 50 ms with linear easing, the anchors sample 0.3, 0.5 and 0.3 in that order. A valid interpolate function that fills and returns one reusable number array for each call overwrites the cached 0.3 result with the 0.5 result. The last anchor then paints 0.5 instead of 0.3.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache retains caller-owned interpolation storage
- confidence: sure

## A failed color tween start retains a target for a node that never animated
- where: packages/animator/src/colorHelpers.ts:61 (tweenColors)
- scenario: Start a color tween whose custom interpolator throws on its first sample. The helper inserts a target before sampling and the engine rejects the animation before attaching it. Repeat for transient node ids and the registry retains each row even though no handle is returned and nothing paints. These failed starts should release the rows they created.
- evidence: read
- severity: low
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: slot allocation precedes fallible startup with no rollback
- confidence: sure

## Advancing a loop early leaves its previous pass running after cancel
- where: packages/animator/src/loop.ts:114 (createLoop)
- scenario: Store a pass's next callback and call it to skip ahead, as loop.passes.test.ts does. Cancel the loop before the skipped pass finishes. Advance dropped the only handle to that pass without stopping it, so cancel stops only the new pass and the skipped one still emits ticks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: advance forgets a pass that is still active
- confidence: sure

## A loop can wait on a stagger that already waits on the loop
- where: packages/animator/src/loop.ts:22 (refuseUnwaitable)
- scenario: Start a loop with a short tween first, then a stagger whose first item returns the loop handle. When the tween finishes, have the loop's second factory return the stagger handle. Both factories accept their handles because each cycle check searches only its own composite kind. Neither composite can complete, and pausing the loop recursively pauses the stagger and the loop again.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/stagger.ts
- size: design
- cause: separate dependency graphs omit edges between composite kinds
- confidence: sure

## End watchers run before other animations tick on the same frame
- where: packages/animator/src/animatorEvents.ts:43 (AnimatorEvent)
- scenario: Register a short target tween followed by a longer tween with onTick. On the short tween's finishing frame its end watcher runs from startOffsetTween's tick, before the later tween's onTick. A watcher relying on the documented ordering reads the previous frame's value from that later tween.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts, packages/animator/src/engine/frame.ts, packages/animator/src/engine/table.ts
- size: design
- cause: end delivery is synchronous inside individual ticks
- confidence: sure

## Stagger calls a custom interpolator twice with the same clamped progress
- where: packages/animator/src/colorHelpers.ts:213 (staggerVertexColors)
- scenario: Use easeOutBack on two anchors whose local progress is 0.5 and 0.7 in one frame. Both easing outputs exceed 1, but differ, so the cache misses twice and the interpolator receives 1 twice despite the once-per-distinct-progress contract.
- evidence: read
- severity: low
- fix: packages/animator/src/colorInterpolate.ts
- size: function
- cause: caching by eased progress before clamping it for the callback
- confidence: sure

## Element styles inherited from shared defaults vanish in compositor keyframes
- where: packages/animator/src/elementTarget.ts:90 (writeStyle)
- scenario: Return a style object created with an enumerable prototype property for the value's opacity, such as Object.create({ opacity: value }). The inline path and compositor eligibility enumerate opacity, but the sampled keyframe spread drops it. An otherwise eligible compositor tween then has no opacity keyframes and cannot show the fade.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/handoff/eligible.ts, packages/animator/src/engine/handoff/run.ts
- size: function
- cause: inline style and keyframes enumerate different property sets
- confidence: sure

## Files read

packages/animator/src/animatorEvents.ts
packages/animator/src/axisNames.ts
packages/animator/src/colorArrays.ts
packages/animator/src/colorCycle.ts
packages/animator/src/colorHelpers.ts
packages/animator/src/colorInterpolate.ts
packages/animator/src/colorRegistry.ts
packages/animator/src/createHostedAnimator.ts
packages/animator/src/elementTarget.ts
packages/animator/src/index.ts
packages/animator/src/loop.ts
packages/animator/src/observe.ts
packages/animator/src/pbt.fixture.ts
packages/animator/src/react.ts

<!-- done: 9 findings, files read: 14 -->
