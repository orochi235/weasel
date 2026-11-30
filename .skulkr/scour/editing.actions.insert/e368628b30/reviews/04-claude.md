# Findings: editing.actions.insert

## Click-to-place a polygon or star comes out √2× the asked size and turned 45°
- where: packages/editing/src/actions/insert/placeAction.ts:72 (placeAction run)
- scenario: a binding `{ kind: 'polygon', size: { width: 100, height: 100 } }` on `place`. The action builds the shape as a from-center drag to `at + size/2`, and `buildExtras` turns a center drag into `radius = hypot(dx, dy)` = 70.7 and `rotation = atan2(50, 50)` = 45°. The node is a polygon about 141 units across, rotated 45°, where the docstring promises "a node of `params.kind` at `params.size`". A rect or sticky is right because its extent is the box; a radial kind's extent is the radius (`isCommittableExtent`'s own comment says so). The fix is to drive radial kinds to `min(w, h) / 2` along a fixed direction, or to pass `radius`/`outerRadius` and `rotation` explicitly.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/placeAction.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: size fed in as a drag to the corner, which radial kinds read as a radius and an angle
- confidence: sure

## A behavior that claims the release with an empty `Op[]` leaves the press-cleared selection gone, with no undo
- where: packages/editing/src/actions/insert/commit.ts:44 (commitInsert)
- scenario: a behavior's `onEnd` returns `[]`, which `reduceBehaviorEnd` counts as a claim. `selectionOps` is left out for an empty list (`r.length > 0 ? … : r`), and `commitRunOps` returns `true` through `applyOps` (or whatever `applyBatch([])` gives). So `onEnd` sees `committed = true` and skips `restoreSelection`. The selection that `beginInsert` cleared at the press is never restored, and no history entry records the clear, so undo can't bring it back either. A non-empty claim records the clear, and an abort (`null`) restores it; only the empty claim loses it.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: empty claim counted as a commit without carrying the selection change
- confidence: likely

## A throw from the snap dep at press leaves the selection cleared
- where: packages/editing/src/actions/insert/session.ts:101 (beginInsert)
- scenario: `beginInsert` clears the selection first, then calls `createSpanSnap(...)` and `snap.start(...)`. These reach the consumer's `snap.begin` and `at`, and `gestureReaders`/`moveGestureAdapter` come after them. Only the behaviors' `onStart` loop is wrapped in the try that restores the selection and closes the snap. If a consumer snap dep throws on `begin`/`at`, the press fails with the selection gone. The same throw from `snap.start` also leaves the start's `placed` session open.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: try/restore covers only onStart, not the snap calls after the clear
- confidence: likely

## A behavior's `onCancel` that throws skips putting the selection back
- where: packages/editing/src/actions/insert/commit.ts:15 (cancelInsert)
- scenario: Escape mid-draw. `runBehaviorCancel` runs before `restoreSelection`, with no try between them. A behavior whose `onCancel` throws leaves the selection that the press cleared gone. `onEnd`'s outer `finally` still closes the snap, but it does not restore the selection. The commit path does restore it in a `finally`, so cancel and commit answer the same question two ways.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: restore not in a finally on the cancel path
- confidence: sure

## Files read
packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 4 findings, files read: 14 -->
