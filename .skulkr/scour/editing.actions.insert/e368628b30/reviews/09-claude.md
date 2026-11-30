## insert.rotate reads only deltaY, so Shift+wheel rotation does nothing on macOS
- where: packages/editing/src/actions/insert/rotateAction.ts:27 (insertRotateAction.run)
- scenario: polygon/star tools bind `insert.rotate` to `{ kind: 'wheel', mods: { shift: true } }` (usePolygonTool.tsx:104, useStarTool.tsx:98). On macOS a Shift+mouse-wheel arrives as a horizontal scroll (deltaY 0, deltaX ≠ 0); `run` returns at `deltaY === 0`, so the shape never turns. `toolOptionSteps.ts:94` already falls back to `deltaX` when `deltaY` is 0 for this exact reason; the two wheel readers answer the question two ways.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/rotateAction.ts, packages/core/src/interactions/actions/actionParamSchema.ts
- size: line
- cause: Shift+wheel axis swap not handled
- confidence: sure

## place does not commit a polygon or star at `params.size`, and tilts it 45° toward the corner
- where: packages/editing/src/actions/insert/placeAction.ts:75 (placeAction.run)
- scenario: a click with `{ kind: 'polygon', size: { width: 100, height: 100 } }` builds its shape as a center drag to `at + (50, 50)`. `buildExtras` then sets `radius = hypot(50, 50) ≈ 70.7` and `rotation = atan2(50, 50) = 45°`. The dep mints a polygon about 141 wide (its extent is its radius, `insertPreviewExtent`), rotated 45°. The doc says the node lands "at `params.size`"; only box kinds do.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: function
- cause: corner-of-box reach used as radial radius and direction
- confidence: likely

## place commits without the committable-extent check the drag applies
- where: packages/editing/src/actions/insert/placeAction.ts:83 (placeAction.run)
- scenario: a `place` binding with `kind: 'pencil'` and a size has no trail (`points` is null), so `buildExtras` hands over `samples: []` and `dep.commit` mints an empty pencil stroke. `commitInsert` gates every commit on `isCommittableExtent`; `place` skips it, so the two insert paths disagree on what is worth committing.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/placeAction.ts
- size: line
- cause: missing isCommittableExtent guard
- confidence: likely

## cancelInsert leaves the selection cleared if a behavior's onCancel throws
- where: packages/editing/src/actions/insert/commit.ts:14 (cancelInsert)
- scenario: a drag is canceled (Escape) and an `InsertBehavior.onCancel` throws. `runBehaviorCancel` throws before `restoreSelection`, so the selection the press cleared is lost. The commit path in action.ts restores in a `finally`, and `beginInsert` restores when `onStart` throws; the cancel path does neither.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: restore not in finally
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
