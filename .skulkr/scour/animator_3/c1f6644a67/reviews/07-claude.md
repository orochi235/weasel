# Findings: animator_3

## useAnimator builds a fresh color and trim registry on every render and throws them away
- where: packages/animator/src/useAnimator.ts:15 (useAnimator)
- scenario: `useRef(createColorOverrideRegistry())` and `useRef(createTrimOverrideRegistry())` evaluate their argument on every render, so each rerender of the host component allocates two registries (maps and an emitter each) and discards them. Only the first is kept. A canvas host that rerenders on every pointer move or frame pays this on every render. They should be built once (lazy `useState(() => …)`, or a null-checked ref).
- evidence: read
- severity: low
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

<!-- done: 1 findings, files read: 7 -->
