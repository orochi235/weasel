## A stagger started at its end (inside a loop or timeline run backward) ignores `supervisor.atEnd`, so it ends at once having shown nothing
- where: packages/animator/src/stagger.ts:230 (runStagger)
- scenario: `animator.loop(...)` played backward (or any composite whose `starting(true, …)` starts a stagger) creates `animator.stagger(items, 80).tween(...)`. The supervisor records `atEnd: true`, but `runStagger` calls `supervisor.starting(false, …)` and fires only the `ms <= 0` items, each at its start. On a clock running backward, each child is already at its start and ends at once; `noteChildDone` → `rewound()` sees `running <= 0 && rate() < 0` and finishes the stagger. Nothing animates, and the later items never fire. `loop.ts:56` reads `supervisor.atEnd` and starts its last pass at its end; the stagger should do the same, starting every item at its end (all pending fired with `starting(true, …)`) and letting them run back in reverse order of delay.
- evidence: read (stagger.ts, supervisor.ts, loop.ts:55-79)
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: function
- cause: atEnd answered by loop, ignored by stagger
- confidence: likely

## `toSkinPolygon` writes a rect's absolute corners into a Float32Array with no `origin`, losing precision far from the origin
- where: packages/animator/src/rig/skin.ts:40 (toSkinPolygon)
- scenario: a rect at `x = 1e6.3, y = 2e6` is skinned: `new Float32Array([x, y, …])` rounds each corner to float32 (ulp 0.0625 at 1e6, 1 at 1.6e7), so the bind-pose shape and every skinned frame are off by up to half an ulp and jitter. `PolygonPath` carries an `origin` for exactly this (geom's booleans test uses `origin: { x: 1e9, y: 1e9 }`); the rect's corners should be stored relative to an origin at `(x, y)` (coords `0, 0, width, 0, …`).
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: line
- cause: absolute coords in float32, no origin
- confidence: sure

## `motionsFromRest` composes motions in float32 matrices, so a skeleton far from the origin skins with large error
- where: packages/animator/src/rig/skin.ts:21 (motionsFromRest)
- scenario: `resolveSkeleton` answers `Float32Array` matrices (`toMat3`). For a rig placed at `(1e5, 1e5)`, `world * inverse(rest)` cancels two large translations in float32 (ulp ~0.008 at 1e5), so even an unmoved joint's motion is not identity and `skinPath` moves every point by that rounding; at 1e6 the error is ~0.06 units per point, visible as shimmer. `skinPath` then works in Float64 from already-rounded matrices. The motion should be computed in float64 (or relative to the rest translation).
- evidence: read (skin.ts, resolveSkeleton.ts toMat3)
- severity: low
- fix: packages/animator/src/rig/skin.ts, packages/animator/src/rig/resolveSkeleton.ts
- size: function
- cause: float32 matrices cancel large translations
- confidence: likely

## `setJointWeights` lets a NaN weight through its clamp and spreads NaN into every other joint's weight on that point
- where: packages/animator/src/rig/weightEdits.ts:25 (setJointWeights)
- scenario: `weights = new Map([[3, NaN]])` with another joint weighing point 3: `Math.min(1, Math.max(0, NaN))` is `NaN`, so `others > 0` scales every other joint by `(1 - NaN) / others` = NaN and sets `own[3] = NaN`. The point's weights are all NaN; `skinPath` then leaves it unmoved, and `jointShares` reports 0 for every joint. The function's own comment promises a NaN is zeroed; the clamp should map NaN to 0 (`!(raw > 0) ? 0 : Math.min(1, raw)`).
- evidence: read
- severity: low
- size: line
- cause: Math.min/max propagate NaN
- confidence: sure

## The stagger overwrites a child's own time scale with its own instead of composing them
- where: packages/animator/src/stagger.ts:113, 165 (CompositeHandle.addChild, applyTimeScale)
- scenario: a factory returns `const h = animator.tween(…); h.setTimeScale(2); return h`. A later `stagger.setTimeScale(0.5)` calls `h.setTimeScale(0.5)`, so that item runs at 0.5 rather than 1; `setTimeScale(1)` after any change leaves it at 1, its own 2 lost. Likewise `addChild` with a stagger scale of 0.5 overwrites the 2 at start.
- evidence: read
- severity: low
- size: function
- cause: child scale replaced, not multiplied
- confidence: likely

## A child already gone when watched is counted done before it is added, driving `running` negative
- where: packages/animator/src/stagger.ts:242 (runStagger fire), 87 (noteChildDone)
- scenario: a factory returns a handle that has already finished or been canceled (e.g. a `tween({ ms: 0 })` that completes on start, or one canceled by a `cancelKey` clash). `watchCompletion` fires at once, so `noteChildDone` decrements `running` to −1 before `addChild` raises it to 0, and `rewound()` runs in between seeing `running <= 0`; with the stagger's clock running backward it finishes the stagger while other items are still running. If it was the last item, `finish()` runs and `addChild` then pushes the child onto the finished composite. `addChild` should come before `watchCompletion`.
- evidence: read
- severity: low
- size: line
- cause: watch registered before child counted
- confidence: likely

## `solveIk` takes a NaN `tolerance` or `iterations` silently and never iterates
- where: packages/animator/src/rig/solveIk.ts:93 (solveIk)
- scenario: `tolerance: NaN` makes `distance() > tolerance` false, so CCD never runs, and `reached` is always false even at the target; `iterations: NaN` likewise skips every sweep. `checkPoints` refuses a non-finite point but these options pass unchecked, giving an unsolved pose with no error. They should throw a `RangeError` as the points do.
- evidence: read
- severity: low
- size: line
- cause: options not validated
- confidence: sure

## Files read
packages/animator/src/rig/skeletonAxes.ts
packages/animator/src/rig/skeletonEdits.ts
packages/animator/src/rig/skin.ts
packages/animator/src/rig/solveIk.ts
packages/animator/src/rig/types.ts
packages/animator/src/rig/weightEdits.ts
packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 7 findings, files read: 11 -->
