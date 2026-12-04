## A coast or a hold on a trim target paints nothing until it ends
- where: packages/animator/src/trimRegistry.ts:162 (edgeOf), also :76 (has)
- scenario: `animator.decay({ target: trims.target('n', 'end'), velocity: -2 })`, or `animator.physics({ ..., to: null })`, or `animator.hold({ target: trims.target('n','end'), value: 0.3 })`, on a node with no `set` override. A coast commits only where it stops, and a hold commits only on release, so `EdgeSlot.painted` stays false while they run. `edgeOf` then returns `undefined`, and `has('n')` returns false. The stroke shows its authored trim for the whole coast or hold, then jumps when the coast stops or the hold is released. Under a `set` override, the `painted && active` guard drops the coast's travel the same way. A tween or spring commits `to` as it starts, so those paint. The fix is to treat `target.active` as painting too. `colorRegistry.ts:193-195` has the same shape.
- evidence: read (holds.ts enterHold attaches the hold without calling `set`; decay.ts and the TargetDecayOptions doc say it "commits where it stops")
- severity: medium
- fix: packages/animator/src/trimRegistry.ts, packages/animator/src/colorRegistry.ts
- size: function
- cause: "painted" set only by a commit, not by an animation running
- confidence: likely

## `SpringOptions.interpolate` is declared but nothing reads it
- where: packages/animator/src/types.ts:94 (SpringOptions.interpolate)
- scenario: `animator.spring({ from, to, interpolate: myPath, onTick })` type-checks, but no spring or physics code reads `o.interpolate`. Grepping the engine finds it only in tweenAnimation.ts, offsetTween.ts and handoff/start.ts. The spring moves each axis on its own and never calls the caller's path, and nothing says so. The options should either drop the field or apply it.
- evidence: read (grep of packages/animator/src/engine)
- severity: low
- fix: packages/animator/src/types.ts or packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: option silently dropped
- confidence: likely

## useAnimator builds two throwaway override registries on every render
- where: packages/animator/src/useAnimator.ts:15-16 (useAnimator)
- scenario: `useRef(createColorOverrideRegistry())` and `useRef(createTrimOverrideRegistry())` evaluate their argument on every render. Each render of the host makes two registries (each with its own Map and emitter) that are thrown away at once. A component that re-renders every frame (a scrubber, an animated readout) allocates two registries a frame.
- evidence: read
- severity: low
- fix: packages/animator/src/useAnimator.ts
- size: line
- cause: eager useRef initializer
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
