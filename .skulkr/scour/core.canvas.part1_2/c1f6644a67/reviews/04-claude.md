## A pose override's path reaches the painter, the cull and drawn bounds in the node's local box, not its painted (world) box, in a composing scene
- where: packages/core/src/canvas/derivedPath.ts:63 (sceneOverridePathOf), used by withDerivedPaths:241, withOverridePathBounds:257, drawnScenes:294
- scenario: a scene whose `composition` composes frames (stored poses local to their container), a path node inside a group translated by (100, 0), its anchors being edited so `scene.overrides` carries a `path`. `withDerivedPaths` hands `scene.overrides.read(id).path` to the painter as `derivedPath` unchanged (no `toPose`), or carried only local box → `toPose` local box (`carryBoxPath(path, shown.pose, toPose(shown))`), while the walk paints the node at its composed world pose. `withoutInheritedFrame` is skipped for override paths too. So the edit preview draws 100 units left of the node, the cull measures the wrong place, and `drawnBoundsScene.derivedPathOf` boxes selection chrome there. The dependency side of the same file does the conversion: `SlotDep.path` returns `pathAsPainted(shown, ctx.local(node), this.pose)`, local box → painted pose; `depFrame.pathAsPainted`'s doc says the override path is given in the unturned box of the node "posed at `box`". So one override path is answered in two frames by two readers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: override path not carried from local box to painted pose when frames compose
- confidence: likely

## A consuming container with copies on a hidden layer is framed with its children's copies, which nothing draws
- where: packages/core/src/canvas/contentBounds.ts:41 (sceneContentBounds)
- scenario: a node with `consumesChildren: true` (a boolean result) and `copiesFromPose`, on a hidden layer. `own = gates.hidden(node) ? unionAabb(scene.childrenOf(node.id).flatMap(shown)) : …` unions its operands' boxes and carries them through every copy. `buildSceneTree` paints none of a consuming node's children (`children = []`), so no copy of anything is drawn. Zoom-to-fit and the minimap frame empty space. `shown` checks `consumesChildren` on this same path; the copies branch does not.
- evidence: read
- severity: low
- size: line
- cause: missing consumesChildren check on the hidden-layer branch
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

<!-- done: 2 findings, files read: 19 -->
