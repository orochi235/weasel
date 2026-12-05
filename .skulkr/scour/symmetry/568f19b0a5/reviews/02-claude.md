## Shift on a wallpaper's row handle snaps the absolute direction, so it cannot set a square or hexagonal row angle unless the step axis already sits on a 15° multiple
- where: packages/symmetry/src/handleDrag.ts:36 (symmetryHandleChange)
- scenario: a wallpaper with `angle` = 10° (set by dragging the step handle without Shift); drag the row handle holding Shift. The `rotate` session's `stepAngles(theta, SNAP_ANGLE_STEP)` snaps the absolute pointer direction to 15° multiples (core `domains/snap/angle2d.ts:63`), and `rowAngle` is stored as `angle - origin.spec.angle`, so it lands on 50°, 65°, 80°, 95°… and never on 60° or 90°. The doc on `createSymmetryHandleAction` says Shift holds the axis to 15° steps; for the row handle what the spec stores, and what makes a lattice square or hexagonal, is the angle relative to the step direction, which should be what snaps.
- evidence: read
- severity: low
- fix: packages/symmetry/src/handleDrag.ts
- size: function
- cause: row angle snapped in absolute terms, stored relative to `angle`
- confidence: likely

## A repeat or wallpaper whose step lands on the center hides the center handle from every press
- where: packages/symmetry/src/guide.ts:200 (createSymmetryGuideLayer hitTest), packages/symmetry/src/guide.ts:66 (guideHandles)
- scenario: a repeat with `spacing` 0, or one shown so far zoomed out that `spacing × scale` is under a pixel. `guideHandles` lists `step` (and for a wallpaper `row`) before `center`, and on a tie hitTest keeps the first one listed, so every press on the center takes the step handle. Dragging it changes `angle`/`spacing` and the center cannot be moved from the guide at all until the step is moved off first. Should prefer `center` on a tie, or keep it reachable when the handles coincide.
- evidence: read
- severity: low
- fix: packages/symmetry/src/guide.ts
- size: line
- cause: tie order puts center last
- confidence: likely

## The guide recomputes the group's whole reach on every hit test and draw, even for kinds that never use it
- where: packages/symmetry/src/controller.ts:160 (guide source `current`), packages/symmetry/src/frames.ts:53 (reachFrom)
- scenario: `current()` calls `reachFrom` on each `hitTest` (every pointer move over the canvas) and each `draw`. `reachFrom` calls `worldPoseOf` per descendant, and each call builds a new `scenePoseFrame` and folds up the parent chain; nested symmetry groups multiply the copy list (`copies.flatMap`). A group of a few thousand shapes, or a repeat nested in a wallpaper (up to 4096 × its own copies, times four corners, per descendant), makes every hover cost that much. The result is only read for the angle knob, which `guideHandles` shows only for `mirror`, `both` and `kaleidoscope`, so for `repeat`, `wallpaper`, `radial` and `point` the work is thrown away.
- evidence: read
- severity: low
- fix: packages/symmetry/src/controller.ts, packages/symmetry/src/guide.ts
- size: function
- cause: reach computed per query, unconditionally, uncached
- confidence: sure

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 3 findings, files read: 11 -->
