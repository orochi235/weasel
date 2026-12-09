# Findings: core.canvas.SceneCanvas.part1_2

## Gesture bounds report a pencil insert the preview layer refuses to draw
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:54 (dispatcherInsertBounds)
- scenario: a pencil drag whose `extras.samples` holds 0 or 1 points (the press frame, or a tap). `resolveOverlays` (interactions/actions/resolveOverlays.ts:138) drops the overlay when `geometry.kind === 'pencil' && samples.length < 2`, so nothing is drawn. `dispatcherInsertBounds` filters only zero-area non-pencils, so it still reports a box: the sample point, or the drag rect when samples are empty. A consumer sizing to gesture bounds grows to cover a preview that is not on screen. The file header says the two "can't disagree". The skip rule is written twice, and the two copies differ.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: function
- cause: skip predicate duplicated with diverging pencil rule
- confidence: sure

## Insert-preview outline goes to screen as `sx·X + pan`, which loses precision far from the origin
- where: packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:33 (insertPreviewCommands)
- scenario: the outline goes through `toScreen = [sx, 0, 0, sy, -vx·sx, -vy·sy]`, so each vertex is `sx·X − sx·vx`, two large products that nearly cancel. With world X ≈ view.x ≈ 1e8 at zoom 1e8, both products are about 1e16, where a double's spacing is about 2 px, so the preview jitters by pixels. `copyToScreen` in the same file computes its translation relative to the view corner for exactly this reason ("so a copy far from the origin keeps its fraction of a pixel"). But the copies wrap content already rounded by the main path, so the protection is lost there too. Mapping `(X − vx)·sx` keeps the precision.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
- size: function
- cause: absolute world→screen affine instead of view-relative
- confidence: likely

## Files read
packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts
packages/core/src/canvas/SceneCanvas/features.ts
packages/core/src/canvas/SceneCanvas/geometryProps.ts
packages/core/src/canvas/SceneCanvas/ingestionProps.ts
packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
packages/core/src/canvas/SceneCanvas/longPressProps.ts
packages/core/src/canvas/SceneCanvas/mergeLayers.ts
packages/core/src/canvas/SceneCanvas/nodeTraits.ts
packages/core/src/canvas/SceneCanvas/pathEditHost.ts
packages/core/src/canvas/SceneCanvas/pointerProps.ts
packages/core/src/canvas/SceneCanvas/poseGeometry.ts

<!-- done: 2 findings, files read: 11 -->
