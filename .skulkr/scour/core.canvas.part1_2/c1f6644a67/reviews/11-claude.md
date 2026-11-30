## A range select (`centersAmong`) can never reach a node on a parallax layer
- where: packages/core/src/canvas/centersBetween.ts:30 (centersAmong)
- scenario: a scene with a layer carrying `parallax`; the select tool's range (shift-click from A to B) where A, B or nodes between are on that layer. `centersAmong` hands `pickWalk` a query with only `hits` and `clipAdmits`, no `inPlane`. `pickWalk`'s `queryFor` (pickWalk.ts:215–223) answers `null` for a plane layer when the query has no `inPlane`, and the loop skips the node (pickWalk.ts:252–253), so it never gets a box. When an end is on the plane the range is `[]`; when only middle nodes are, they drop out of it. The range should include them, as a click selects them.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: query missing inPlane (and inCopy)
- confidence: sure

## Zoom-to-fit carries a copying container's own paint through its copies, though only its children are copied
- where: packages/core/src/canvas/contentBounds.ts:41 (sceneContentBounds)
- scenario: a group with `copiesFromPose` (a symmetry group, say) that paints its own box (`data.background`/`border`) bigger than its members. `buildSceneTree.visitBelow` draws only the children under each copy (buildSceneTree.ts:187–190), and draws the container's own paint once. But `sceneContentBounds` takes `own = boxOf(node.id)` (the box with the container's own paint included) and carries it through every copy. Zoom-to-fit and the minimap then frame N copies of a background that is drawn once. The carried box should be the union of the children's boxes, as the hidden-layer branch already computes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/contentBounds.ts
- size: line
- cause: own box includes the container's own paint
- confidence: likely

## `commandRasterizer` drops any rotation or shear in the page view
- where: packages/core/src/canvas/commandRasterizer.ts:48 (commandRasterizer)
- scenario: a `view` matrix with off-diagonal terms (a rotated page view) is composed into `toRaster`, but only `toRaster[0]`, `[4]`, `[6]` and `[7]` are read to build `sourceRect` and `scale`. `[1]` and `[3]` are ignored, so the session renders `world`-unit paint through an unrotated view and the paint lands in the wrong place. It should either reject such a view or carry the full matrix.
- evidence: read
- severity: low
- size: function
- cause: matrix reduced to scale+translate
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/gestureBounds.ts

<!-- done: 3 findings, files read: 19 -->
