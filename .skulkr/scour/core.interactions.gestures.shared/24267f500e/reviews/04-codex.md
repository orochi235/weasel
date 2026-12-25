## Resize handle entries allow writes that throw on the frozen table
- where: packages/core/src/interactions/gestures/resizeHandles.ts:22 (ResizeHandleAnchor)
- scenario: A consumer holding an entry from the exported RESIZE_HANDLE_ANCHORS can assign a different kind or replace its anchor without a type error. In a module the assignment throws because frozenTable freezes each entry. The exposed fields should reject those writes at compile time.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: mutable entry types on frozen objects
- confidence: sure

## Translating a tagged rectangle through the automatic origin projection drops its rotation
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:34 (AUTO_ORIGIN_PROJECTION.translate)
- scenario: Supply a tagged rectangle with a rotation, like the rectPose in packages/core/src/canvas/SceneCanvas/poseGeometry.test.ts, to the automatic origin projection. Translating it dispatches to translatePath, which builds a rectangle containing only kind and bounds. A pure translation should preserve the rotation and other pose fields.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: rectangle path translation rebuilds the pose from bounds
- confidence: sure

## GestureContext.current is documented as the running pose but omits earlier move behavior changes
- where: packages/core/src/interactions/gestures/types.ts:37 (GestureContext.current)
- scenario: Stack a move behavior that rounds a drag from 13 units to 10 ahead of one that reads ctx.current to draw a position readout. The second behavior reads the pose at 13 while the preview moves by 10. The public contract should say that move and clone onMove receive the pre-behavior pose map and should use the proposed transform to account for earlier behavior answers.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: pose map populated before the behavior fold
- confidence: sure

## onSettled runs for behaviors that omit onStart
- where: packages/core/src/interactions/gestures/types.ts:125 (ActionBehavior.onSettled)
- scenario: Register a behavior with only onSettled, as in packages/editing/src/integration/interactions/actions/behaviorSettled.test.ts. Its callback runs on close even though its onStart never ran. Document that settlement covers behaviors reached during startup, including ones with no onStart hook.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/05-input/08-behaviors.md
- size: line
- cause: documentation describes optional hook execution as eligibility
- confidence: sure

## BehaviorEnd.answered can be true for the first behavior
- where: packages/core/src/interactions/gestures/types.ts:140 (BehaviorEnd)
- scenario: An action has already claimed a commit and calls the exported runBehaviorEnd helper. Even with only one behavior, that behavior sees answered true and its returned ops are ignored. The field description should cover a commit claimed by the action itself, as well as an earlier behavior answer or throw.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/05-input/08-behaviors.md
- size: line
- cause: field documentation omits action-owned decisions
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 5 findings, files read: 6 -->
