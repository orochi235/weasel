## Click-to-place passes the click's event facts through to the node's extras, unlike a drag insert
- where: packages/editing/src/actions/insert/placeAction.ts:10 (CLICK_FIELDS / run)
- scenario: `immediateRunParams` lays `clientX`, `clientY`, `bodyTarget`, `bodyKind` and `viewId` under a click's params (`routing/src/interactions/dispatcher/inputFacts.ts:125-133`, `:116`). `CLICK_FIELDS` strips only `world`, `press`, `affordance`, `mods` and `roles`, so the rest stay in `binding`. For a consumer-defined kind, `buildExtras`'s default case spreads every param into the extras (`extras.ts:91`), so the `insert` dep gets `clientX`/`clientY`/`bodyTarget`/`bodyKind`/`viewId` as if the tool had set them. A drag insert of the same tool hands over only the binding's params. The two paths answer "what reaches the extras" differently, and a custom dep that reads one of those names, `rotation` included when the event is a pinch, gets screen data instead.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: incomplete denylist of event fields
- confidence: sure

## The preview's `lands` ignores a quantize rule that moves a node's data and leaves its pose alone
- where: packages/editing/src/actions/insert/lands.ts:23 (insertLanding)
- scenario: `insertLanding` reads only `quantizedNodePose` and returns `undefined` when the pose is unchanged (`pose === node.pose`). `outputGrid.ts` also exports `quantizedShape`, which returns the stored data as well as the pose, so the rule can quantize data. Take a kind whose geometry lives in its data, such as a path the dep mints with an identity pose and points in data. Under a stored grid it commits snapped, but the preview shows no `lands`, so the outline drawn does not match what commits.
- evidence: read (`outputGrid.ts:126-146`); not traced through `storedOf` for every kind
- severity: low
- fix: packages/editing/src/actions/insert/lands.ts
- size: function
- cause: compares pose only, not quantized shape
- confidence: likely

## Click-to-place commits a pencil (or other zero-extent) node with nothing to draw
- where: packages/editing/src/actions/insert/placeAction.ts:76 (run)
- scenario: the drag path refuses a degenerate shape through `isCommittableExtent` (`commit.ts:51`), but `placeAction` calls `dep.commit` without it. Take a `place` binding of `kind: 'pencil'` with a `size` and no `samples`. `buildExtras` gives `samples: []` (`extras.ts:84`), and the click commits an empty stroke node plus a history entry. The two commit paths answer "is this worth committing" differently.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: missing committable check on place path
- confidence: likely

## A throw from a behavior's `onCancel` leaves the cleared selection unrestored
- where: packages/editing/src/actions/insert/commit.ts:14 (cancelInsert)
- scenario: Escape mid-draw with a behavior whose `onCancel` throws. `runBehaviorCancel` throws before `restoreSelection` runs. `onEnd`'s `finally` closes the snap but does not restore the selection, so what was selected before the press stays deselected. The commit path guards this with its own `finally` (`action.ts:117-121`), and `beginInsert` does too for `onStart`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: restore not in finally
- confidence: sure

## `beginInsert` clears the selection before steps that can throw, and only `onStart` is guarded
- where: packages/editing/src/actions/insert/session.ts:108 (beginInsert)
- scenario: the selection is cleared at line 108. `parentAt(site)` (insertParent over a consumer `canDropInto`), `snap.start` (a consumer snap dep's `begin`/`at`), `gestureReaders`/`readers.view()` and `moveGestureAdapter` all run before the `try` that wraps the behaviors' `onStart`. A throw from any of them aborts the press with the prior selection gone and, after `snap.start`, a snap session left open with its marks drawn. The `onStart` catch shows the intended contract: close the snap and restore the selection.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: try block covers only onStart
- confidence: likely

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

<!-- done: 5 findings, files read: 14 -->
