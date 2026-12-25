## The resize handle table exposes frozen entries as writable
- where: packages/core/src/interactions/gestures/resizeHandles.ts:54 (RESIZE_HANDLE_ANCHORS)
- scenario: A chrome extension takes a corner entry and assigns a custom kind or changes its nested anchor before reusing it. Both assignments typecheck, but the entries and anchors are frozen and strict-mode assignment throws. The exported table and layout results should expose read-only entries and anchors so extensions know to copy before customizing.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/resizeHandles.ts
- size: design
- cause: shallow readonly array type over deep-frozen data
- confidence: sure

## Automatic origin translation discards extra fields from tagged rectangle poses
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:33 (AUTO_ORIGIN_PROJECTION.translate)
- scenario: An extension translates a rectangle pose with kind 'rect' and a rotation or custom metadata field using the default projection. The pose satisfies RectPath structurally, so translatePath builds a fresh object with only kind and bounds. A translation should move x and y while preserving the remaining pose fields, as the default projection does for an untagged rectangle.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/shared/originProjection.ts
- size: line
- cause: tagged rectangle translation rebuilds the pose
- confidence: sure

## The settled callback documentation makes an optional start callback sound required
- where: packages/core/src/interactions/gestures/types.ts:125 (ActionBehavior.onSettled)
- scenario: A move behavior supplies only onSettled to observe the commit. The public comment promises it for behaviors whose onStart ran, but runBehaviorStart includes behaviors without onStart and the successful move dispatches onSettled to them, as behaviorSettled.test.ts verifies. The contract should say a behavior may provide onSettled by itself.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/types.ts
- size: line
- cause: callback documentation conflates starting a behavior with invoking its optional hook
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 3 findings, files read: 6 -->
