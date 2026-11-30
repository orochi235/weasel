## Under a composing scene, the painter and the cull get a pose override's path in the node's local box while the pose they get is the world (painted) one
- where: packages/core/src/canvas/derivedPath.ts:247 (withDerivedPaths), also :259 (withOverridePathBounds) and :61 (sceneOverridePathOf)
- scenario: the scene composes frames (`composesFrames(scene.composition)`), and a path node sits inside a group posed at x=100. A path-edit preview writes a pose override with a `path`. `sceneOverridePathOf` (no `toPose`) returns `scene.overrides.read(id).path` as stored. Per `pathAsPainted`'s contract in `core/scene/depFrame.ts:77`, that path is in "the unturned box of a node posed at" its *local* pose, and `SlotDep.path` (:150) carries it with `pathAsPainted(shown, local, pose)` to the painted pose before a derivation reads it. `withDerivedPaths` gets `pose` = the world pose `buildSceneTree` folded, but only applies `withoutInheritedFrame` when there is no override path. So it hands the raw local-frame path to `pathPainter`, which paints `ctx.derivedPath` as-is (`nodeShapes/pathPainter.ts:30`). The preview draws 100 units off, without the container's translation and with the container's turn applied about the wrong box. The `toPose` branch has the same problem: it carries from local box to local box (`carryBoxPath(path, shown.pose, toPose(shown))`), never to the composed pose. `withOverridePathBounds` culls against the same misplaced path, so the node can also be culled while it is on screen. A dependency reading the same override through `SlotDep` sees it in the right place, so the same question gets two different answers.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: override path not carried from local box to painted pose when frames compose
- confidence: likely

## A derived path drawn turned by its node's own rotation is boxed unturned by drawnBoundsOf
- where: packages/core/src/canvas/drawnBounds.ts:117 (derivedBoundsOf)
- scenario: a node that derives its path (`dependsOn` set) and carries its own `rotation`. In `withDerivedPaths` the path is carried by `undo·redo`, so that the walk's pose wrap turns it by the node's own frame (`derivedPath.ts:270`, "the wrap turns it by its own frame alone, as it does a root's"). The path is therefore painted rotated. `derivedBoundsOf` returns `boundsOfPath(path)` with no transform, and its `inkCtx` is built from a zero box, so the screen map is unturned too. Selection chrome, resize and alignment then sit on the unrotated path box, not on the ink. `centersBetween` (`boundsOfPath(derived)`) reads the same unturned box.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/drawnBounds.ts, packages/core/src/canvas/centersBetween.ts
- size: function
- cause: own frame of a derived node ignored when boxing its path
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
