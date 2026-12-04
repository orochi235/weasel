# Findings: animator_1

## tweenVertexColors and staggerVertexColors read the caller's `from`/`to` arrays live, so editing them after the call changes a running animation
- where: packages/animator/src/colorHelpers.ts:91 (tweenVertexColors), packages/animator/src/colorHelpers.ts:172 (staggerVertexColors)
- scenario: a caller passes a scratch buffer as `from` (or `to`), e.g. `tweenVertexColors(animator, { from: buf, to, ms: 500, ... })`, then reuses `buf` for the next call or the next frame. `tweenColors` hands the tween `opts.from.slice()` / `opts.to.slice()`, but the `interpolate` it installs ignores those copies and calls `colorsAt(t)`. For a tween that is `interp(opts.from, opts.to, t)` (line 91); for a stagger, `colorsAt` closes over the destructured `from`/`to` (line 162), which are the caller's arrays. So every later frame blends the edited buffer, and the run jumps or ends somewhere other than the `to` it was started with. It should blend the arrays as they were at the call, as the slices passed to `animator.tween` suggest was intended, and as `ColorOverrideRegistry.set` does for an array ("kept as it is now").
- evidence: read (tweenAnimation.ts:68 confirms the tween calls `o.interpolate(o.from, o.to, eased)`, and the helper's closure discards those arguments)
- severity: medium
- fix: packages/animator/src/colorHelpers.ts
- size: function
- cause: closure over uncopied caller arrays
- confidence: sure

## An element target with a NaN `sampleRate` hands `Element.animate` no keyframes
- where: packages/animator/src/elementTarget.ts:96 (createElementTarget)
- scenario: `createElementTarget({ element, style, value, sampleRate: NaN })`, where the rate is computed (say from a refresh-rate reading that is not available yet) and comes out NaN. `opts.sampleRate ?? 60` keeps the NaN. When a run is handed to the compositor, `sampleTimes` (engine/handoff/motion.ts:164) gets `n = Math.max(1, Math.min(cap - 1, NaN))`, which is NaN, so its loop pushes no times and `animate` gets `[]`. The element shows nothing for the run's duration, though the animator reports it as running. It should refuse a rate that is not positive and finite at construction, or fall back to the default. 0 and negative rates already clamp to 2 keyframes, so NaN is the only case that breaks.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: line
- cause: unvalidated option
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
packages/animator/src/rig/autoSkin.ts
packages/animator/src/rig/mirrorPose.ts
packages/animator/src/rig/resolveSkeleton.ts

<!-- done: 2 findings, files read: 17 -->
