## A stagger can paint the wrong anchor colors when a custom interpolator reuses its output array
- where: packages/animator/src/colorHelpers.ts:216 (staggerVertexColors)
- scenario: Stagger three anchors from origin 1 with a custom interpolator that fills and returns the same output buffer on each call. During the overlap, the outer anchors share one progress and the middle anchor has another. The middle anchor's call overwrites the cached buffer for the first progress, so the last anchor receives the middle anchor's progress instead of matching the first.
- evidence: read
- severity: medium
- size: line
- cause: mutable interpolation result cached by reference
- confidence: sure

## A color cycle survives cancelAll called from its installation notification
- where: packages/animator/src/colorCycle.ts:102 (cycleVertexColors)
- scenario: A color registry subscriber calls animator.cancelAll() when it sees a cycle's new override, for example to stop animation as the view is being dismissed. The cycle has already published its override but has yet to acquire its keep-alive entry. After cancelAll returns it acquires the entry and keeps painting and redrawing.
- evidence: read
- severity: medium
- size: function
- cause: override published before its cancellation is registered
- confidence: sure

## A pass that calls next before returning can leave its own animation running after loop cancellation
- where: packages/animator/src/loop.ts:136 (createLoop)
- scenario: Use the synchronous advance pattern exercised in loop.test.ts. Pass 0 starts a 100 ms tween, calls next(), and returns its tween handle. Pass 1 starts another tween. Cancel the loop while both are running. The loop cancels pass 1, but pass 0 keeps ticking because its returned handle was discarded as soon as pass.advanced was true.
- evidence: read
- severity: medium
- size: function
- cause: advanced pass bypasses ownership and cancellation tracking
- confidence: sure

## Hosted disposal can strand an animation started by a cancel observer during the cleanup microtask
- where: packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)
- scenario: A watch listener starts a fallback animation when a running animation is canceled, then starts one final fallback when that first fallback is canceled. Calling dispose cancels the original, and its cleanup microtask cancels the first fallback. The final fallback's frame request is ignored while sweeping, leaving it active forever because the disposed host ignores ticks. This requires only two restarts and violates the dispose contract for animations started by its cancel notifications.
- evidence: read
- severity: medium
- size: design
- cause: starts are still accepted while teardown suppresses frame requests
- confidence: sure

## An end watcher runs before later animations have ticked
- where: packages/animator/src/animatorEvents.ts:43 (AnimatorEvent)
- scenario: Register two tweens in order that end on the same frame. The later tween's onTick writes its final value to application state. A watcher listening for the first tween's end still sees the second tween's previous value because the first tween calls reportEnd synchronously inside its tick. The event contract says end is delivered after every animation has ticked.
- evidence: read
- severity: low
- size: line
- cause: event documentation describes deferred delivery for synchronous notifications
- confidence: sure

## Canceling a color cycle also erases colors held by a previous animation
- where: packages/animator/src/colorCycle.ts:91 (cycleVertexColors)
- scenario: Start and cancel a vertex-color tween midway so its target keeps the stopped colors. Install a cycle on the same channel, then cancel just its handle. Canceling the cycle should remove its function override and reveal the target's held colors. It calls the registry's broader clear operation, which also removes the resting target and leaves the scene's base colors.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: cycle teardown uses a clear operation that also drops the target
- confidence: sure

## A failed frame request leaves a color cycle installed without a cancel handle
- where: packages/animator/src/colorCycle.ts:106 (cycleVertexColors)
- scenario: Use a hosted animator whose requestFrame throws during startup, as in the repository's holdRows startup-error test. cycleVertexColors throws after it has installed and subscribed to its override. The keep-alive registration has already added its table entry but has yet to attach its cancel callback. No handle is returned, and even cancelAll cannot remove the function override or its subscription.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/animatorApi.ts, packages/animator/src/engine/table.ts
- size: function
- cause: cycle publishes before a fallible registration without rollback
- confidence: sure

## Numeric keys in a plain-object target disappear from its axis-name type
- where: packages/animator/src/axisNames.ts:9 (AxisName)
- scenario: Create a plain-object target over an object literal such as { 0: 10, 1: 20 }. Its default axes are named '0' and '1' by Object.keys, but Target.axisIndexes and hold options reject either string because the inferred keys are numeric literals and AxisName intersects them with string. Named access should accept the same field names the target declares at runtime.
- evidence: read
- severity: low
- size: design
- cause: type drops numeric object keys before stringifying names
- confidence: sure

## An overshooting stagger can call the custom interpolator twice with the same progress in one frame
- where: packages/animator/src/colorHelpers.ts:215 (staggerVertexColors)
- scenario: Stagger two anchors 5 ms apart with 100 ms per anchor and easeOutBack. At 75 ms their eased values differ but both exceed 1. The stagger caches by the unclamped values, so the custom interpolator receives two calls with the same full arrays and progress 1 in that frame. Its contract promises one call per distinct progress.
- evidence: read
- severity: low
- size: line
- cause: memoization precedes progress clamping
- confidence: sure

## Synchronous loop advancement can overflow the stack on a long run of skipped passes
- where: packages/animator/src/loop.ts:130 (createLoop)
- scenario: Use the factory's synchronous next() pattern covered in loop.test.ts to skip passes with no work. A long run of skipped entries, such as thousands of hidden items before the next visible item in an imported scene, nests one advance and factory call per entry before any returns. A finite count still throws a stack overflow instead of reaching the visible entry.
- evidence: read
- severity: low
- size: function
- cause: synchronous next recursively advances the loop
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

<!-- done: 10 findings, files read: 14 -->
