## insert.rotate reads only deltaY, so Shift+wheel on a mouse rotates nothing where the browser/OS turns it into deltaX
- where: packages/editing/src/actions/insert/rotateAction.ts:27 (insertRotateAction.run)
- scenario: polygon/star tools bind `insert.rotate` to `{ kind: 'wheel', mods: { shift: true } }`. On macOS (and Chrome/Edge on Windows) a Shift+mouse-wheel notch arrives as `deltaX ≠ 0, deltaY = 0`; `run` returns at `deltaY === 0`, so the in-flight shape never rotates. The engine already answers this question the other way in `wheelPan` (packages/core/src/core/viewport/wheelHandler.ts:66, "falls back to deltaX/deltaY whichever is nonzero" for Shift+wheel); rotate should read `deltaY || deltaX` the same way.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/rotateAction.ts, packages/core/src/interactions/actions/actionParamSchema.ts
- size: line
- cause: Shift+wheel axis swap ignored
- confidence: likely

## insert.rotate scales raw deltaY with no deltaMode normalization, so line-mode wheels rotate ~0.75° per notch
- where: packages/editing/src/actions/insert/rotateAction.ts:9 (ROTATION_SENSITIVITY)
- scenario: Firefox on Windows/Linux reports a mouse notch as `deltaMode = 1, deltaY = 3` and the dispatcher passes `event.deltaY` through raw (packages/routing/src/interactions/dispatcher/inputFacts.ts:139). 3 × π/720 ≈ 0.75° per notch instead of the ~25° the constant is tuned for, so rotating a shape takes ~30 notches. `@weasel-js/ui-input`'s `wheel.ts` already normalizes deltaMode for this.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/rotateAction.ts (or the dispatcher's wheel params)
- size: line
- cause: deltaMode not normalized
- confidence: likely

## A throwing behavior `onCancel` leaves the selection the press cleared unrestored
- where: packages/editing/src/actions/insert/commit.ts:14 (cancelInsert), packages/editing/src/actions/insert/action.ts:106 (onEnd)
- scenario: select nodes, start an insert drag with a behavior whose `onCancel` throws, press Escape. `runBehaviorCancel` runs every behavior and rethrows; `restoreSelection(session)` on the next line never runs, and `onEnd`'s cancel branch has no `finally` for it, so the selection stays empty. The commit branch guards the same restore with `finally` (action.ts:111-114), so the two endings answer "is the selection put back when a behavior throws" differently.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: restore not in finally
- confidence: sure

## placeAction leaks the click's event fields into a custom kind's extras
- where: packages/editing/src/actions/insert/placeAction.ts:10 (CLICK_FIELDS), :72-73 (run)
- scenario: the dispatcher's immediate params for a click carry `clientX`, `clientY`, `bodyTarget`, `bodyKind`, `viewId` (and `held`/`carry` for other events) beside `world/press/affordance/mods/roles` (packages/routing/src/interactions/dispatcher/inputFacts.ts:125-132, 116). `CLICK_FIELDS` strips only the latter, and `buildExtras`'s default case returns `{ ...params, kind }`, so a click-placed consumer kind hands its `insert` dep `extras.clientX`, `extras.bodyTarget` (a hit-test object), `extras.viewId`, … that a drag insert of the same kind never carries; a dep that spreads extras into node data persists them.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: incomplete event-field strip list
- confidence: sure

## beginInsert clears the selection before steps that can throw, and only the behaviors' onStart is guarded
- where: packages/editing/src/actions/insert/session.ts:108-130 (beginInsert)
- scenario: the selection is cleared at :110, then `insertParent` (consumer `canDropInto`/`insertInto`), `createSpanSnap`/`snap.start` (consumer `snap` dep's `begin`/`at`) and `gestureReaders` run outside the `try` at :131. A throw from any of them leaves the selection cleared and, after `snap.start`, the start's snap session open with its marks drawn; only a throw from `onStart` restores the selection and closes the snap.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: try covers only onStart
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

<!-- done: 5 findings, files read: 14 -->
