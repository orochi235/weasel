## A binding's `minSize` turns a polygon's or star's drag-direction rotation (and from-center radius) off the drag
- where: packages/editing/src/actions/insert/shape.ts:39 (reachMinimum), read by insertShape → buildExtras (packages/editing/src/actions/insert/extras.ts:28)
- scenario: a polygon tool whose binding carries `minSize: { width: 20, height: 20 }`, no `rotation` param. Drag straight right 200 px (dy = 0). `reachMinimum` pushes each axis out on its own, so `current` becomes (start.x + 200, start.y + 20); `buildExtras` takes `rotation = atan2(20, 200)` ≈ 5.7°, and in center mode `radius = hypot(200, 10)`. A short drag right (dx = 3) gives 45°. The shape should point along the drag (0° for a horizontal drag), as it does without `minSize`; the minimum should grow the extent without turning it. Any horizontal or vertical drag shallower than the minimum on one axis is tilted.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/shape.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: rotation read from min-adjusted end, not the drag
- confidence: likely

## A throw in `beginInsert` after the selection clear, outside the `onStart` try, leaves the selection cleared and the start's snap session open
- where: packages/editing/src/actions/insert/session.ts:107 (beginInsert)
- scenario: the selection is cleared at line 101, then `createSpanSnap`, `snap.start(...)` (host snap dep's `begin`/`at`), `gestureReaders(ctx.deps)`, `readers.view()`/`plane()` and `moveGestureAdapter(...)` all run before the `try` that only wraps the behaviors' `onStart`. A snap dep or view reader that throws there leaves the user's selection gone with no insert and no undo entry, and `snap.start`'s `placed` session (its marks) never ended. The restore-on-throw the `onStart` path has should cover everything after the clear.
- evidence: read
- severity: low
- size: function
- cause: try/catch scope narrower than the clear
- confidence: likely

## A behavior whose `onStart` throws leaves the behaviors whose `onStart` already ran without `onCancel` or `onSettled`
- where: packages/editing/src/actions/insert/session.ts:132 (beginInsert)
- scenario: two bound behaviors; the first's `onStart` sets up state (a listener, a mark), the second's throws. The catch closes the snap and restores the selection, then rethrows; the dispatcher reports the start as thrown and no handle exists, so `onEnd` never runs `runBehaviorCancel`/`runBehaviorSettled`. The first behavior's setup is never torn down. The insert's own `onEnd` always settles every behavior; the throw path should too.
- evidence: read
- severity: low
- size: line
- cause: no settle on start failure
- confidence: likely

## A behavior's `Op[]` answer is dropped when the canvas has no scene, though `applyOps` is there
- where: packages/editing/src/actions/insert/commit.ts:36 (commitInsert)
- scenario: a scene-less insert (the `insert` dep mints nodes itself, which session.ts explicitly supports) with a behavior whose `onEnd` returns ops. `if (!session.scene) return false;` discards the answer silently, and the plain insert does not run either, so the release does nothing. With `session.applyOps` present the ops could be applied; otherwise the answer should at least not be swallowed without a trace.
- evidence: read
- severity: low
- size: line
- cause: scene required for behavior ops path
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

<!-- done: 4 findings, files read: 14 -->
