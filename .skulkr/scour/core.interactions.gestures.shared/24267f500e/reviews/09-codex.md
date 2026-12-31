## Edge resize handles can appear on a collapsed target after zooming
- where: packages/core/src/interactions/gestures/resizeHandles.ts:103 (edgeHandlesFit)
- scenario: A 300 × 300 box with a linear transform of [3, 1, 9, 3] has no inverse. At 10% zoom the projected sides both exceed the default 48 px minimum, and scaling the matrix entries before computing the determinant makes the two products round differently. The helper enables edge handles for a collapsed target, so a user can grab an edge whose local drag delta cannot be computed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: singularity recomputed after rounded screen scaling
- confidence: sure

## The rectangular origin projection drops the pose type from its return signature
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:15 (RECT_ORIGIN_PROJECTION)
- scenario: A caller uses the exported rectangular projection to translate a Bounds pose, then passes the result to an API requiring Bounds. The implementation keeps width and height, but the declared result only has x and y, so the call fails typechecking. The same signature prevents using the constant as an OriginProjection<Bounds>.
- evidence: read
- severity: low
- fix:
- size: design
- cause: concrete return type for a subtype-preserving operation
- confidence: sure

## The automatic path origin disagrees with the explicit path projection for flipped rectangles
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:35 (AUTO_ORIGIN_PROJECTION.getOrigin)
- scenario: A RectPath with x=106 and width=-22 has a drawn left edge at 84. With both grid points in range on a 10-unit grid, pathOriginProjection chooses 80 and shifts the shape left by 4, while the default chooses 110 and shifts it right by 4. The default snap session promises a path's bounds origin, which here is 84.
- evidence: read
- severity: low
- fix:
- size: line
- cause: coordinate dispatch bypasses normalized path bounds
- confidence: sure

## Resize constraints can return frame changes the resize discards
- where: packages/core/src/interactions/gestures/types.ts:181 (ResizeMoveResult.pose)
- scenario: A BoundsConstraint<Bounds> returns the proposed pose with a changed rotation or transform. That pose type accepts both fields, and the hook promises a pose override. The resize copies only x, y, width and height from the result, then supplies the original rotation and transform to the next constraint. A bounds-only return type would make the supported override explicit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: result type wider than the fields the action consumes
- confidence: sure

## Clone and lasso behavior types accept an ignored history option
- where: packages/core/src/interactions/gestures/types.ts:46 (ActionBehavior.defaultTransient), packages/core/src/interactions/gestures/types.ts:322 (LassoSelectBehavior), packages/core/src/interactions/gestures/types.ts:353 (CloneBehavior)
- scenario: A clone behavior that sets defaultTransient: true and a lasso behavior that sets defaultTransient: false both typecheck. Clone still records history and lasso still commits transiently, as specified for those actions. Their behavior types should reject this option. The built-in selectFromLasso already supplies the unused field.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts, packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.test.ts
- size: design
- cause: action-specific option inherited through a shared behavior type
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 5 findings, files read: 7 -->
