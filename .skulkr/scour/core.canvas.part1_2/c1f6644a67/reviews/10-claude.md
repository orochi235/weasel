## sceneContentBounds frames the copies of a copy-drawing container under a hidden ancestor
- where: packages/core/src/canvas/contentBounds.ts:38 (sceneContentBounds)
- scenario: a hidden group (`hidden: true`) contains a symmetry group (a container with `copiesFromPose`). `buildSceneTree` and `shown()` prune the hidden group's whole subtree, so nothing of it paints. The copies loop walks `scene.nodes` and skips a node only when `flags.hidden(node)` holds for the node itself, or an ancestor consumes its children. It never checks for a hidden ancestor. So the symmetry group's `boxOf` box, carried through every copy, is added to the content bounds. Zoom-to-fit and the minimap then frame content that is not drawn. It should skip a node when any ancestor `hidesSubtree`, just as the `consumed` check skips a consumed operand.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/contentBounds.ts
- size: line
- cause: copies loop checks only the node's own hidden flag, not its ancestors'
- confidence: sure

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
