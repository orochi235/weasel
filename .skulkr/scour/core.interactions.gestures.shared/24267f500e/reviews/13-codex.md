## The settle contract gives the wrong verdict for empty insert claims
- where: packages/core/src/interactions/gestures/types.ts:64 (ActionBehavior.onSettled)
- scenario: An insert behavior returns [] from onEnd to claim the release without writing ops. Insert suppresses the default insert, but commitInsert returns false for the empty answer, restores the prior selection, and passes false to onSettled. The shared onSettled contract explicitly says a behavior's claim with no ops counts as committed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: insert applies a special empty-claim policy absent from the shared contract
- confidence: sure

## Resize constraints can require pose fields the resize action never supplies
- where: packages/core/src/interactions/gestures/types.ts:188 (BoundsConstraint)
- scenario: A consumer declares a BoundsConstraint<Bounds & { limits: { minWidth: number } }> and reads proposed.pose.limits.minWidth to clamp its custom nodes. That constraint is assignable to UseResizePolicyDepSourceOptions.constraints because the behavior hooks are bivariant methods and the result's narrower pose is assignable to Bounds. The resize frame builds proposed.pose from the synthetic bounds and optional rotation or transform, so limits is undefined even when the selected node stores it. The first resize move throws. The public constraint entry point should reject callbacks that require fields outside the box it supplies.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/contexts.ts, packages/editing/src/deps/resizePolicy.ts
- size: design
- cause: bivariant callbacks accept a narrower type for a synthesized box
- confidence: sure

## Edge handle eligibility can treat a singular frame as invertible after zoom
- where: packages/core/src/interactions/gestures/resizeHandles.ts:103 (edgeHandlesFit)
- scenario: A 100 × 100 box with transform [1, 3, 3, 9] has a singular target frame, as determined by targetTransformOf. At view scale { x: 1, y: 0.1 } and the usual 8 px radius, the screen-space determinant check subtracts 3 * (3 * 0.1) from 9 * 0.1. The rounded products differ and both projected side lengths clear the threshold, so resizeHandlesFor includes edge handles on a collapsed frame. Eligibility should agree with the target frame's existing invertibility decision at either zoom.
- evidence: read
- severity: low
- fix:
- size: line
- cause: singularity is recomputed from rounded screen-space products
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 3 findings, files read: 7 -->
