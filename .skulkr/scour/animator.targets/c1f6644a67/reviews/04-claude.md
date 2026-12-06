## A hold on a trim-override target paints nothing while it holds
- where: packages/animator/src/trimRegistry.ts:162 (edgeOf), packages/animator/src/trimRegistry.ts:72 (has)
- scenario: `animator.hold({ target: animator.trimOverrides.target(id, 'end'), value: 0.4 })` on an edge nothing has animated before. A hold attaches without committing (`enterHold` in engine/holds.ts calls `attach` and folds a layer, and never calls `set`), so `slot.painted` stays false. With no `set` override, `edgeOf` returns `undefined`, and `has(id)` is false, so the stroke shows its authored trim for the whole hold. It only jumps to the held value when `release()` commits it. It should paint the held value from the start, the way `target.read()` reports it. With a `set` override on the edge, the hold's offset is dropped too, because `painted && active` is false.
- evidence: read (trimRegistry `painted` set only in `set`; engine/holds.ts:99-108 enterHold never commits)
- severity: medium
- fix: packages/animator/src/trimRegistry.ts
- size: function
- cause: "painted" keyed on a commit, but holds move a target without committing
- confidence: likely

## `SpringOptions.interpolate` is declared and passed along, and no spring reads it
- where: packages/animator/src/types.ts:93 (SpringOptions.interpolate)
- scenario: `animator.spring({ from, to, interpolate: myLerp, onTick })`. The only places that read `o.interpolate` are engine/tweenAnimation.ts, engine/offsetTween.ts and engine/handoff/start.ts, all of them tween code. stagger.ts:323-324 passes it into `animator.spring` anyway. The spring ignores the function the caller gave and moves the value along its own axes. The option should either take effect or be removed from the type.
- evidence: read (grep for `interpolate` across packages/animator/src, outside tests)
- severity: low
- fix: packages/animator/src/types.ts, packages/animator/src/stagger.ts
- size: line
- cause: dead option on the spring's public type
- confidence: likely

## TweenOptions says `interpolate` is required for a non-number T, and it is not
- where: packages/animator/src/types.ts:66 (TweenOptions.interpolate)
- scenario: The doc says "Required when T is not `number`". But tweenAnimation.ts:23-28 falls back to `axesOf(o.from)` and throws only when the value is not a number, an array of numbers, or a plain numeric object. So `tween({ from: [0, 0], to: [1, 1], ms, onTick })` works without an interpolator. A reader writes interpolators they don't need, or thinks array tweens are unsupported.
- evidence: read
- severity: low
- fix: packages/animator/src/types.ts
- size: line
- cause: stale doc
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
