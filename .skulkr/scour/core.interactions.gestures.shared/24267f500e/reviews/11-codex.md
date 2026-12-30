## Resize hits expose a frozen shared anchor as writable scratch
- where: packages/core/src/interactions/gestures/resizeHandles.ts:67 (frozenTable)
- scenario: A custom resize action uses the exported CornerResizeScratch contract and sets its per-gesture anchor.x to 'free' to constrain a corner drag to one axis. The assignment typechecks and throws in the action. The writable scratch field should accept the assignment, or the field's type should require the action to copy it.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/affordances/cornerResize.ts
- size: line
- cause: the bind callback hands out the frozen table entry's anchor by reference through a mutable type
- confidence: sure

## Packed polygon poses with top-level position metadata snap metadata instead of geometry
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:35 (AUTO_ORIGIN_PROJECTION.getOrigin)
- scenario: A scene uses a PolygonPath extended with numeric x and y fields, for example a triangle whose packed bounds start at (12, 23) with position metadata (0, 0). The default scene snap projection reads (0, 0) as the origin. Calling the same projection's translate changes only the extra fields, leaving the triangle's outline in place. The default Path projection should use and move the packed outline even when a Path carries extra fields.
- evidence: read
- severity: low
- size: function
- cause: the top-level x/y heuristic takes precedence over the packed polygon discriminator
- confidence: sure

## Clone and lasso behaviors accept a history option their actions never read
- where: packages/core/src/interactions/gestures/types.ts:46 (ActionBehavior.defaultTransient)
- scenario: A behavior declares defaultTransient: true for both a move and its Alt-drag clone. The move suppresses its history entry, while the clone still records a normal Clone batch. The lasso alias also accepts the field and selectFromLasso actually sets it, although endLasso applies returned ops through the same adapter path regardless of the field. The option should either affect these actions or be excluded from the behavior types that ignore it.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts, packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.test.ts
- size: design
- cause: the base behavior type exposes a lifecycle option regardless of whether the action implements it
- confidence: sure

## Reusing a typed move callback for clone silently drops its cursor and overlays
- where: packages/core/src/interactions/gestures/types.ts:343 (CloneBehaviorResult)
- scenario: A consumer writes a shared onMove callback returning a BehaviorResult with a transform, a cursor and an overlay, then assigns it to both a MoveBehavior and its clone field. Both assignments typecheck. The regular drag uses the cursor and overlay, while Alt-drag applies only the transform. The clone result type should reject the unsupported fields when the callback is shared, or the clone action should consume them.
- evidence: read
- severity: low
- size: design
- cause: Pick omits fields from the clone result without rejecting them in structurally assignable callback return types
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 4 findings, files read: 7 -->
