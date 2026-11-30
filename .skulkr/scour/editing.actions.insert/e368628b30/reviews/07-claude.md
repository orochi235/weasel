## Shift+wheel rotation is a no-op on macOS mouse wheels: `insert.rotate` reads only `deltaY`
- where: packages/editing/src/actions/insert/rotateAction.ts:26 (insertRotateAction.run)
- scenario: polygon/star tools bind `insert.rotate` to `{ kind: 'wheel', mods: { shift: true } }` (usePolygonTool.tsx:104, useStarTool.tsx:98). On macOS, browsers deliver a Shift+mouse-wheel tick as horizontal scroll (`deltaX` ≠ 0, `deltaY` = 0); the dispatcher passes both through unswapped (channels/wheel.ts:42–43, inputFacts.ts:139). `run` reads `params.deltaY ?? 0`, sees 0 and returns, so Shift+wheel mid-draw never rotates the shape on a Mac with a mouse. It should take the dominant axis (or `deltaY || deltaX`) for this binding.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/rotateAction.ts, packages/core/src/interactions/actions/actionParamSchema.ts
- size: line
- cause: reads one wheel axis under a Shift binding
- confidence: likely

## Click-to-place makes a polygon or star larger than `params.size`, and ignores its aspect
- where: packages/editing/src/actions/insert/placeAction.ts:74 (placeAction.run)
- scenario: `place` with `{ kind: 'polygon', size: { width: 100, height: 100 } }` builds extras from a center-mode "drag" from the click to `(at.x + 50, at.y + 50)`. In center mode `buildExtras` (extras.ts:39–45) sets `radius = hypot(dx, dy)` = 70.7, the half-diagonal, and `insertPreviewExtent` treats it as the circumradius, so the placed polygon spans ~141 × 141, not 100 × 100. A non-square size (the test's 40 × 20) gives a ~45 × 45 polygon, overflowing the height by more than 2×. Rects and ellipses at the same size come out exactly `size`. The doc promises a node "at `params.size`"; the radius should be derived so the shape fits the box (or the polygon placed in corner mode inscribed in the size's box).
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/placeAction.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: center-mode radius is the drag length, place feeds it the box's half-diagonal
- confidence: sure

## A behavior answering `[]` with an `applyOps` dep loses the selection the press cleared, with no undo
- where: packages/editing/src/actions/insert/commit.ts:42 (commitInsert)
- scenario: `beginInsert` clears the selection at press (session.ts:91–94). On release a behavior's `onEnd` answers `[]` (handled, nothing to add). `commitInsert` passes `r` unchanged (`r.length > 0 ? [...selectionOps, ...r] : r`), so the selection clear is not in any batch; `commitRunOps` with `applyOps` present returns `true` for an empty batch (runLifecycle.ts:117–118). `onEnd` sees `committed === true` and skips `restoreSelection`, so the prior selection is gone and no undo step brings it back. Either the empty answer should count as not committed (restore), or the selection op should go in regardless of `r`'s length.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: empty behavior batch reported as a commit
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

<!-- done: 3 findings, files read: 14 -->
