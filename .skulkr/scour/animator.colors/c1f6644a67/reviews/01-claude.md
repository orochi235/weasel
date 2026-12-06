## createHostedAnimator passes `host.now` unbound, so a host whose `now()` reads `this` throws
- where: packages/animator/src/createHostedAnimator.ts:43 (createHostedAnimator)
- scenario: a host written as a class or object method, `class WorkerHost { t = 0; now() { return this.t; } requestFrame() { … } }`, passed as `createHostedAnimator(new WorkerHost())`. `requestFrame` and `cancelFrame` are wrapped in arrows that call them on `host`, but `now: host.now` is handed to `createAnimatorCore` bare. The core then calls it detached (`createPacing(clock, …, host.now, …)` calls `now()` at engine/core.ts:230, and `frameOrigin` calls it as `host.now()` on the core's own host object), so `this` is `undefined` or the wrong object and `this.t` throws or reads `undefined` → NaN frame times. `AnimatorHost` declares `now(): number` as a method, so the class form is a valid way to implement it. Expected: `now` is bound the same way the other two host calls are.
- evidence: read
- severity: medium
- fix: packages/animator/src/createHostedAnimator.ts
- size: line
- cause: method passed without its receiver
- confidence: sure

## createElementTarget accepts a `sampleRate` that is NaN, so a compositor handoff samples no keyframes
- where: packages/animator/src/elementTarget.ts:97 (createElementTarget)
- scenario: `createElementTarget({ element, style, value, sampleRate: NaN })`, for example a rate computed from a missing setting. Nothing checks it. When a run is handed to the compositor, `sampleTimes(ms, NaN, cap)` (engine/handoff/motion.ts:164) gets `n = Math.max(1, Math.min(cap - 1, NaN)) = NaN`, its loop `i <= NaN` never runs, and it returns `[]`, so the run is built from zero keyframes. A rate of 0 or below quietly turns into 2 keyframes. Expected: a `RangeError` for anything that is not a positive finite rate, as the package's other numeric options (`msPerCycle`, `anchorMs`, `count`) throw.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: line
- cause: unvalidated option
- confidence: likely

## resolveSkeleton builds world matrices in Float32, so a rig far from the origin loses precision
- where: packages/animator/src/rig/resolveSkeleton.ts:22 (toMat3)
- scenario: a skeleton whose root bind is at `x = 1e6` (a rig placed in a large world). `toMat3` stores the translation in a `Float32Array`, where values near 1e6 snap to steps of 0.0625. `autoSkin`'s `bonesOf` reads joint positions from these matrices and measures distances against path points held as doubles. A path point lying exactly on a bone then measures a nonzero distance, so it no longer "follows that bone alone" as `autoSkin` promises, and posed joint positions jitter by up to the same step. Expected: translations keep double precision until the GPU boundary.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/resolveSkeleton.ts, packages/animator/src/rig/autoSkin.ts
- size: function
- cause: Float32 matrix storage for world positions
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

<!-- done: 3 findings, files read: 17 -->
