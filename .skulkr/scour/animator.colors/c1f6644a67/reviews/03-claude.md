# Findings: animator_1

## resolveSkeleton builds every joint matrix in Float32, losing precision for a rig far from the origin
- where: packages/animator/src/rig/resolveSkeleton.ts:22 (toMat3)
- scenario: a skeleton whose root bind sits at x = 100000 (a rig placed in document coordinates) resolves its world translations in a Float32Array, whose step at that magnitude is about 0.008. Child joints and `autoSkin`'s bone segments (autoSkin.ts:26, built from `resolveSkeleton`) are then off by up to that much, so a path point lying exactly on a bone no longer has distance 0 and is not given to that bone alone, as `autoSkin`'s doc promises. Doubles would keep these exact.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/resolveSkeleton.ts, packages/animator/src/rig/autoSkin.ts
- size: function
- cause: Float32 storage for world-space math
- confidence: likely

## cycleVertexColors produces NaN colors for a base whose length is not a multiple of 4
- where: packages/animator/src/colorCycle.ts:56 (override)
- scenario: the registry hands a function override whatever `base` the painter has (`resolve` checks only that the result has the same length). With base.length = 6, `n` is 1.5, so `% n` gives fractional indexes and `base[aIdx]` reads undefined, so the interpolator gets NaN/undefined channels. `apply` accepts the result because its length matches, and NaN colors get painted. `tweenVertexColors` and the other helpers reject such lengths (`validateLengths`); the cycle has no such check and should fall back to `base`.
- evidence: read
- severity: low
- size: line
- cause: no length validation on base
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

<!-- done: 2 findings, files read: 17 -->
