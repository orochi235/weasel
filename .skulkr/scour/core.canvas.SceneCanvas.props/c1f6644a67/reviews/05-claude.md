## `pickTolerancePx` documents "Default 4" but the `targets.pickTolerancePx` kit setting comes first
- where: packages/core/src/canvas/SceneCanvas/geometryProps.ts:42 (SceneCanvasGeometry.pickTolerancePx)
- scenario: an app sets the kit setting `targets.pickTolerancePx` to 8 and leaves the prop unset. The doc says the slop is 4, but `useScenePickers.ts:183` resolves `geometry?.pickTolerancePx ?? kitPickTolerancePx ?? DEFAULT_PICK_TOLERANCE_PX`, so the slop is 8. A consumer reading the prop doc can't tell the kit setting exists, and can't tell why the prop is ignored when they unset it. (`longPressProps.ts` names its kit-setting fallback; this prop doesn't.)
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/geometryProps.ts
- size: line
- cause: doc omits kit-setting fallback
- confidence: sure

## A preset that both includes and refines another is ordered behind it, so its refinement doesn't hold
- where: packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures, `place`)
- scenario: preset `r` has `includes: [p]` and `refines: ['p']`, for example a bundle that wants its own nudge tried ahead of the nudge in the preset it includes. `place(r)` places `p` first through `includes`. Inside `place(p)`, `r` is found as a refiner, but `place(r)` returns at once because `r` is already marked placed. So `ordered` ends up `[p, r]`, and `p`'s actions register ahead of `r`'s, the reverse of what `refines` promises. `direct` still records r→p, so `refines('r','p')` is true for merges while action order says otherwise: one question answered two ways. Nothing throws or warns.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/features.ts
- size: function
- cause: includes-first placement overrides refines without a diagnostic
- confidence: likely

## Files read
packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts
packages/core/src/canvas/SceneCanvas/features.ts
packages/core/src/canvas/SceneCanvas/geometryProps.ts
packages/core/src/canvas/SceneCanvas/ingestionProps.ts
packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
packages/core/src/canvas/SceneCanvas/longPressProps.ts
packages/core/src/canvas/SceneCanvas/mergeLayers.ts
packages/core/src/canvas/SceneCanvas/nodeTraits.ts
packages/core/src/canvas/SceneCanvas/pathEditHost.ts
packages/core/src/canvas/SceneCanvas/pointerProps.ts
packages/core/src/canvas/SceneCanvas/poseGeometry.ts

<!-- done: 2 findings, files read: 11 -->
