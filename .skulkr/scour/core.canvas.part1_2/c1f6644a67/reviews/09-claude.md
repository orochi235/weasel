## drawnBoundsOf boxes a derived node by its path alone, dropping the ink of the children it still paints
- where: packages/core/src/canvas/drawnBounds.ts:89 (drawnBoundsOf → derivedBoundsOf)
- scenario: a container with `dependsOn: 'children'` (or a list) that does not set `consumesChildren`, such as a hull or outline group, derives its path from its children's poses, and the walk (`buildSceneTree.visitBelow`) still paints those children. A child with a thick stroke, or one drawn past the derived outline, reaches outside the box. `drawnBoundsOf` takes the `derivedBoundsOf` branch, which unions the path box with the painter's stroke and never calls `paintedMembers`/`membersExtents`. So selection chrome, alignment and fit sit inside the painted ink. The non-derived branch (`inkExtentsOf`) does fold in member extents, so the two branches answer the same question two ways.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: derived branch skips member extents
- confidence: likely

## The LOD rung is picked at the node's world pose while its cull and painter read the drawn pose
- where: packages/core/src/canvas/buildSceneTree.ts:221 (buildSceneTree visit)
- scenario: a scene with an output grid (`drawnPose` given) and a `lod` walk. `drawn = drawnPose(node, pose)` feeds `culled` and `drawOne`, but `lod.pick(node, pose, v)` measures the unsnapped world pose. A node whose snapped size on screen crosses a rung threshold (a small node the grid widens to a whole cell) gets the rung for a size it is not drawn at. The rung and the paint should come from the same pose.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: line
- cause: two poses for one node's decisions
- confidence: likely

## commandRasterizer drops the view's off-diagonal terms when it plans the source rect
- where: packages/core/src/canvas/commandRasterizer.ts:47 (commandRasterizer)
- scenario: `view` is typed as a full `GlMat3`. A caller passing a page view with rotation or skew gets `toRaster = toPixels·view`, but only `toRaster[0]`, `[4]`, `[6]` and `[7]` are read into `sourceRect` and `scale`. So `world`-unit paint resolves through an axis-aligned view that differs from the given one, and lands misplaced and unrotated. The code should either reject a non-axis-aligned view or carry the full transform through.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/commandRasterizer.ts
- size: function
- cause: assumes diagonal view matrix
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
