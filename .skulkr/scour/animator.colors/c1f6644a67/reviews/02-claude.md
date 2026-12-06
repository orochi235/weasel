## createHostedAnimator hands the core `host.now` unbound, so a class-based host's `now()` loses `this`
- where: packages/animator/src/createHostedAnimator.ts:45 (createHostedAnimator)
- scenario: a host written as a class, `class WorkerHost { t = 0; now() { return this.t; } requestFrame() {…} }`, passed to `createHostedAnimator(new WorkerHost())`. `requestFrame` and `cancelFrame` are wrapped in arrows that call them as methods, but `now: host.now` is passed bare; core then calls it unbound (`createPacing(..., host.now, ...)` at engine/core.ts:65 calls `now()`, and frameOrigin calls it on the deps object). `this` is undefined (or the deps object), so `this.t` throws a TypeError or reads undefined → NaN clock. Should be `now: () => host.now()`, as the other two methods already are.
- evidence: read
- severity: medium
- size: line
- cause: method passed without its receiver
- confidence: sure

## Color tweens and staggers interpolate from the caller's live `from`/`to` arrays, not the copies they took
- where: packages/animator/src/colorHelpers.ts:93 (tweenVertexColors), packages/animator/src/colorHelpers.ts:172 (staggerVertexColors)
- scenario: `tweenColors` passes `opts.from.slice()` / `opts.to.slice()` to `animator.tween`, but the `interpolate` it installs ignores those and calls `interp(opts.from, opts.to, t)` (and stagger's `colorsAt` closes over the destructured `from`/`to`), i.e. the caller's own arrays. A caller that reuses one scratch buffer — fills it, starts a tween, refills it for the next node or the next frame — changes the in-flight animation's path, and a buffer shrunk or grown after `validateLengths` passed produces wrong-length output or NaNs. The copies should be what the interpolator reads.
- evidence: read
- severity: medium
- size: function
- cause: closure captures caller arrays instead of the defensive copies
- confidence: sure

## cycleVertexColors' doc says the override reads `performance.now()`; it reads the animator's clock
- where: packages/animator/src/colorCycle.ts:35 (cycleVertexColors doc)
- scenario: the override is `(base, tMs) => …` and uses the `tMs` the painter passes to `colorOverrides.resolve` (the animator's clock, per `ColorOverrideFn`'s doc), so it follows animator pause/time scale/hosted clocks as the painter supplies them, not `performance.now()`. A reader of the doc expecting wall-clock behavior (e.g. under a hosted animator on a worker clock, or with `follow`) is told the wrong thing.
- evidence: read
- severity: low
- size: line
- cause: stale doc
- confidence: likely

## resolveSkeleton composes joint matrices in Float32, losing precision for rigs placed far from the origin
- where: packages/animator/src/rig/resolveSkeleton.ts:22 (toMat3)
- scenario: `toMat3` stores the translation in a `Float32Array`, and each `mat3.multiply` down the chain stays in float32. A skeleton whose root bind sits at x = 100000 (a rig authored in a large world/document space) resolves joints only to ~0.008 units, and deep chains accumulate the error; `autoSkin` then measures distances from those rounded joint positions. Doubles (or resolving relative to the root) keep it exact.
- evidence: read
- severity: low
- size: function
- cause: float32 matrices for world transforms
- confidence: likely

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
packages/animator/src/rig/autoSkin.ts
packages/animator/src/rig/mirrorPose.ts
packages/animator/src/rig/resolveSkeleton.ts

<!-- done: 4 findings, files read: 17 -->
