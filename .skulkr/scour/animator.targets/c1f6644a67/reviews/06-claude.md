# Findings: animator_3

## `SpringOptions.interpolate` is accepted and never read: a spring's `interpolate` is silently dropped
- where: packages/animator/src/types.ts:92 (SpringOptions.interpolate)
- scenario: `animator.spring({ from: 0, to: 1, interpolate: (a, b, t) => customPath(a, b, t), onTick })`, or a stagger builder's `.spring({ interpolate })` (stagger.ts:323 forwards it). The option type-checks, but no spring or physics engine file reads `interpolate` (a grep of `packages/animator/src` outside tests finds it read only in `tweenAnimation.ts`, `offsetTween.ts` and `handoff/start.ts`, all tween paths). The spring runs a straight per-axis spring and `onTick` never sees the custom path; for a non-numeric `T` it throws even though an `interpolate` was given, which the same interface's doc ("any other value throws") contradicts by offering the option at all. It should either shape the spring's output, as the tween's does, or not be in the type.
- evidence: read
- severity: medium
- fix: packages/animator/src/types.ts, packages/animator/src/staggerTypes.ts, packages/animator/src/stagger.ts (or the spring engine, if it is to be honored)
- size: function
- cause: option declared with no consumer
- confidence: sure

## Files read
packages/animator/src/target.ts
packages/animator/src/targetTable.ts
packages/animator/src/targetTypes.ts
packages/animator/src/trimRegistry.ts
packages/animator/src/types.ts
packages/animator/src/useAnimator.ts
packages/animator/src/useAnimatorOptions.ts

<!-- done: 1 findings, files read: 7 -->
