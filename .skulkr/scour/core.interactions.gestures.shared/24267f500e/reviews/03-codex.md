## Auto origin translation drops extra fields from rectangular poses
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:34 (AUTO_ORIGIN_PROJECTION.translate)
- scenario: Pass a rectangular pose with `kind: 'rect'` and a rotation, as used in packages/core/src/canvas/SceneCanvas/poseGeometry.test.ts. Translating through the exported projection returns a bare RectPath, losing the rotation instead of shifting the original pose with its rotation intact.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transform.ts
- size: line
- cause: rectangle translation reconstructs only the base path fields
- confidence: sure

## Skew can hide edge handles on a box whose screen sides clear the size threshold
- where: packages/core/src/interactions/gestures/resizeHandles.ts:98 (edgeHandlesFit)
- scenario: At unit zoom and an 8 px hit radius, a 60 by 60 box under the shear `[1, 0, 1, 1, 0, 0]` has sides of 60 and about 85 screen pixels, and each midpoint is at least 30 pixels from either corner on its side. The helper requires about 68 units of width and hides all edge handles even though both sides meet its documented 48 px rule.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/resizeHandles.ts
- size: function
- cause: perpendicular edge separation is measured in place of side length
- confidence: sure

## The onSettled documentation excludes behaviors that receive the callback
- where: packages/core/src/interactions/gestures/types.ts:125 (ActionBehavior.onSettled)
- scenario: Register a move behavior with only an onSettled callback, as in packages/editing/src/integration/interactions/actions/behaviorSettled.test.ts. The callback runs despite there being no onStart hook, contrary to the documented condition. A behavior can use this hook for cleanup even when it declares no startup work.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/types.ts
- size: line
- cause: documentation describes hook execution instead of participation in the gesture
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 3 findings, files read: 6 -->
