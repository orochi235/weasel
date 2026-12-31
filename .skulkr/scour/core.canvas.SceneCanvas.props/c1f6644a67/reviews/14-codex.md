# core.canvas.SceneCanvas.part1_2

**Commit** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 2 | 2 |

## SC-PRESET-MIXED-CYCLE — Mixed preset dependencies silently reverse gesture precedence

**Location** `packages/core/src/canvas/SceneCanvas/features.ts:257`  
**Severity** Medium

**Behavior.** Enabling a preset can silently put its actions behind actions it declares it refines. If both actions bind the same gesture and registration order breaks the tie, the wrong action can run.

**Evidence.** Suppose preset A includes B, A refines C, and C refines B. The declared order requires B before A, A before C, and C before B. With `[A, C]` enabled, `place(B)` marks B as placed, then recurses into C and A. A’s attempt to place its included B returns immediately, so the resolver emits A, C, B. With `[C, A]`, it emits B, A, C, silently reversing C and B. The cycle check at lines 271–273 follows only refinement edges, so it accepts both orders.

## SC-INSERT-COPY-BOUNDS — Rotated insert copies overstate the canvas extent

**Location** `packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:56`  
**Severity** Low

**Behavior.** During an insert drag, a rotated copy can make a host that sizes to in-flight content reserve space where the preview draws nothing. That extra space disappears when the drag ends.

**Evidence.** `dispatcherInsertBounds` applies the copy transform to the corners of the source geometry’s axis-aligned box. `insertPreviewCommands.ts:90` applies the same world copy to the actual preview geometry. For a diagonal line from `(0, 0)` to `(10, 10)` copied with a 45-degree rotation, the copied line is vertical. The transformed box still reports a width of about 14.14 world units. `useContentBounds.ts:63` unions that oversized box into the reported content bounds while the gesture is active.

## Files read

- `packages/core/src/canvas/SceneCanvas/poseGeometry.ts`
- `packages/core/src/canvas/SceneCanvas/features.ts`
- `packages/core/src/canvas/SceneCanvas/mergeLayers.ts`
- `packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts`
- `packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts`
- `packages/core/src/canvas/SceneCanvas/nodeTraits.ts`
- `packages/core/src/canvas/SceneCanvas/ingestionProps.ts`
- `packages/core/src/canvas/SceneCanvas/longPressProps.ts`
- `packages/core/src/canvas/SceneCanvas/geometryProps.ts`
- `packages/core/src/canvas/SceneCanvas/pathEditHost.ts`
- `packages/core/src/canvas/SceneCanvas/pointerProps.ts`

<!-- done: 2 findings, files read: 11 -->
