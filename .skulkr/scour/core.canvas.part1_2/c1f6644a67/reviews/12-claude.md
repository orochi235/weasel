## A level-of-detail rung that skips children drops visible descendants when the container itself is not painted (hidden layer, or another layer under `forLayer`)
- where: packages/core/src/canvas/buildSceneTree.ts:228 (visit)
- scenario: a group on a hidden layer (or, in a `forLayer` render, on a layer other than `forLayer`) holds children on a visible layer. Zoomed out until the group's `lod` picks `'box'` (or `'none'`), `lod.pick` runs even though the group has no bucket. Then `pick.skip` is true, so `visitBelow` is never called, and the box that is meant to "draw in place of the subtree" is not drawn either, because the group has no bucket. The children on the visible layer vanish and nothing stands in for them. Expected: a node that paints nothing because of its layer gates the LOD skip the way it gates its own paint. Either don't consult `lod` (or ignore `skip`/`'none'`) when `bucket` is undefined, or let the descendants walk on.
- evidence: read (`BUILT_IN` box/none rungs carry `children: 'skip'` in lod/lodWalk.ts:40-41; `buildSceneTree` itself documents that a hidden-layer node's children still paint)
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: line
- cause: LOD pick not gated on the node being painted
- confidence: likely

## Level of detail picks a rung from the world pose while cull and paint use the output-grid `drawnPose`
- where: packages/core/src/canvas/buildSceneTree.ts:227 (visit)
- scenario: a scene with an output grid, so `drawnPose` moves or resizes nodes. `lod.pick(node, pose, v)` measures the node's size on screen from the undrawn `pose`, but the painter and the cull both read `drawn`. When the grid changes a node's size, the rung is chosen for a size the node isn't drawn at, so it can flip to `'box'` or `'none'` early or late. Expected: pick from the same pose the painter reads (`drawn`).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: line
- cause: two poses answer "where the node is drawn"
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

<!-- done: 2 findings, files read: 19 -->
