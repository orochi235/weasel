## The default origin projection moves a polygon's extra coordinates instead of its outline
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:43 (AUTO_ORIGIN_PROJECTION.translate)
- scenario: A scene uses a packed `PolygonPath & { x: number; y: number }` with a top-level position for application metadata. The default origin projection reads those fields and changes only them when translating the pose. The polygon's packed coordinates and optional geom origin stay put, so the rendered outline does not move. Core's automatic pose descriptor recognizes the same pose as a polygon and translates its geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: top-level position takes priority over the packed polygon discriminator
- confidence: sure

## An insert behavior's empty commit claim settles as a failed commit
- where: packages/core/src/interactions/gestures/types.ts:58 (ActionBehavior.onSettled)
- scenario: An insert behavior handles release itself and returns `[]` to claim it without an op, then uses `onSettled` to distinguish a successful claim from cancel. The shared contract explicitly includes an empty claim among successful commits. `commitInsert` returns false for the empty answer, and `closeInsert` restores the pre-gesture selection and reports false to the behavior. The insert-specific selection restoration can be intentional, but consumers cannot infer that exception from the callback's declared contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared settlement contract omits insert's empty-answer exception
- confidence: sure

## Lasso behaviors expose a history option the action ignores
- where: packages/core/src/interactions/gestures/types.ts:322 (LassoSelectBehavior)
- scenario: The built-in `selectFromLasso()` sets `defaultTransient: true`, and its test checks that value. A caller can supply a lasso behavior with `defaultTransient: false` through the same interface, but both values take the same always-transient commit path. The lasso type should omit the setting so behavior authors cannot configure history for an action that always applies ops transiently.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts, packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.test.ts
- size: design
- cause: lasso inherits a history setting from the shared behavior type
- confidence: sure

## MoveEnd.translateOps accepts an unselected ancestor as a dragged root
- where: packages/core/src/interactions/gestures/types.ts:124 (MoveEnd.translateOps)
- scenario: Select and drag two siblings inside an unselected group. A custom drop behavior passes the group's id to `end.translateOps` while assembling its own batch. The contract says an id outside the dragged roots is ignored. Instead, `followingIds` builds its wanted set from the supplied ids and uses `holderOf` to walk up from each selected sibling. Both walks reach the unselected group, so the helper emits translate ops for both siblings.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/translate.ts
- size: line
- cause: ancestor matching runs before validating the requested roots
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
