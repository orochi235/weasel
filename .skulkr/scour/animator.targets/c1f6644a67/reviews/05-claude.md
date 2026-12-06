## `SpringOptions.interpolate` is declared but silently ignored
- where: packages/animator/src/types.ts:89 (SpringOptions.interpolate)
- scenario: `animator.spring({ from: colorA, to: colorB, interpolate: lerpColor, onTick })` with a non-numeric `T`, trusting the option the type offers → `startPhysics` (engine/physicsAnimation.ts:24) goes by `axesOf(from)` alone and never reads `interpolate`, so the call throws for the non-numeric value, and for a numeric one the given path is dropped without a word. The option should either be honored or removed from the type (no spring path in engine/ reads it: grep for `interpolate` finds only the tween, offset-tween and handoff starts).
- evidence: read
- severity: medium
- fix: packages/animator/src/types.ts (drop the field), or packages/animator/src/engine/physicsAnimation.ts (honor it)
- size: line
- cause: option declared with no consumer
- confidence: sure

## `TweenOptions.interpolate` says it is required for every non-number `T`, but arrays and numeric objects tween without it
- where: packages/animator/src/types.ts:63 (TweenOptions.interpolate)
- scenario: a caller tweening `{ x, y }` or `[r, g, b]` reads "Required when T is not `number`" and writes an interpolator they don't need. engine/tweenAnimation.ts:23-28 takes `axesOf(o.from)` and throws only when the value is not a number, an array of numbers, or an object of numeric fields. The doc should say that.
- evidence: read
- severity: low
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

<!-- done: 2 findings, files read: 7 -->
