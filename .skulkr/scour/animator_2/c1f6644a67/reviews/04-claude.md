## toSkinPolygon stores a rect's corners as absolute float32 with no origin, so a rect far from (0, 0) skins quantized
- where: packages/animator/src/rig/skin.ts:40 (toSkinPolygon)
- scenario: `skinPath({ kind: 'rect', x: 300000.3, y: 0, width: 10, height: 10 }, skin, motions)` → the corners go into `new Float32Array([x, y, …])` with no `origin`, so x lands on float32's 1/32 grid at 262,144 and above (300000.3 → 300000.3125). `skinPath` reads those rounded values through `worldCoords` and writes its result with `coordsFrom(rest.origin /* undefined */, moved)`, so the bent shape is quantized as well. The path model's `origin` field exists for this case (`PolygonPath.origin`: "A float32 coordinate at 262,144 is on a 1/32 grid"). toSkinPolygon should set an origin beside the rect (e.g. `{ x, y }`) and store the corners relative to it.
- evidence: read (skin.ts; geom path.ts `PolygonPath.origin` doc; pathOrigin.ts `worldCoords`/`coordsFrom`)
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: float32 coords written without an origin
- confidence: sure

## setJointWeights lets a NaN weight through its 0..1 clamp, which turns every joint's weight at that point to NaN
- where: packages/animator/src/rig/weightEdits.ts:25 (setJointWeights)
- scenario: `weights` maps a point to `NaN` (for example, `brushWeights` given a NaN `radius`: `d >= NaN` is false, so `want = max(had, 1 - d/NaN)` is NaN and it is answered). `Math.min(1, Math.max(0, NaN))` is NaN, so `w` is NaN. With other joints weighing the point, each is multiplied by `(1 - NaN) / others` = NaN and `own[i] = NaN`. The doc promises a clamp to 0..1, and the same function's comment says a NaN weight is zeroed. Expected: a NaN raw weight reads as 0 (or is skipped).
- evidence: read
- severity: low
- size: line
- cause: Math.min/max propagate NaN
- confidence: sure

## A stagger canceled while its items are starting still calls the factory for each remaining item that starts at once
- where: packages/animator/src/stagger.ts:232 (runStagger, `fire`)
- scenario: `animator.stagger(items, 0, (it) => animator.tween({ …, cancelKey: 'k' }), { cancelKey: 'k' })`. The first item's tween takes key `k`, which interrupts the stagger's own supervisor (offsetTween.ts → `ctx.interrupt`), so the composite is canceled. The `items.forEach` inside `supervisor.starting` keeps going, though: `fire` does not check whether the stagger was canceled, so the factory runs for every later item whose delay is ≤ 0. Each starts a real animation that `addChild` then cancels at once, and each interrupts what the previous one started. The same happens when a factory calls `animator.cancelKey` or `cancelAll`. `fireDue` already returns once `this.canceled` is set; `fire` (or the synchronous loop) needs the same check before it calls the factory.
- evidence: read (stagger.ts; engine/offsetTween.ts:25 and engine/core.ts:129 for the interrupt)
- severity: low
- size: line
- cause: no canceled check before factory on the synchronous start path
- confidence: likely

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

<!-- done: 3 findings, files read: 11 -->
