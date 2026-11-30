## A container that draws copies loses every copy when LOD picks a rung that skips children
- where: packages/core/src/canvas/buildSceneTree.ts:241 (visit)
- scenario: a symmetry group (`copiesFromPose` returning mirrors) zoomed out until LOD picks the built-in `box` rung (`children: 'skip'`, lodWalk.ts:40). `visit` paints the rung's stand-in once at the container's own pose, then skips `visitBelow`. `visitBelow` is also what walks the children under each copy, so no copy is drawn, not even the stand-in. The zoomed-out group shows one box for the authored quadrant. It should show the stand-in under each copy transform, as `sceneContentBounds` frames it (contentBounds.ts carries the box through every copy).
- evidence: read (lodWalk.ts BUILT_IN `box: { children: 'skip' }`; visitBelow is the only place copies are walked)
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: copy expansion lives inside the children walk the skip rung bypasses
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

<!-- done: 1 findings, files read: 19 -->
