# Findings: core.canvas.part1_2

## A pose override's path is handed to the node's own painter in its local frame in a composed scene, while dependents read it carried to the painted pose
- where: packages/core/src/canvas/derivedPath.ts:56 (sceneOverridePathOf), used by withDerivedPaths (line 228), withOverridePathBounds (line 250) and drawnScenes.derivedPathOf (line 293)
- scenario: a scene whose composition composes frames (`composesFrames(scene.composition)`), with a path node inside a group at (100, 0). A pose override carries `path` (an anchor-edit preview, for example). `SlotDep.path` (line 160) treats that path as drawn in the node's local box: `pathAsPainted(shown, ctx.local(node), this.pose)` carries it to the painted world pose. With no `toPose`, `sceneOverridePathOf` returns the raw override path, and `withDerivedPaths` passes it unchanged as `ctx.derivedPath`. Its `withoutInheritedFrame` rebase is skipped when an override path exists, and no box carry happens. `pathPainter` / `DERIVED_PAINTER` draw `derivedPath` as given, as world geometry. So the node paints at its local coordinates, 100 px left of where its world pose puts it and where a connector deriving from it meets it. `withOverridePathBounds` culls against the same unplaced path, and `drawnBoundsScene`'s chrome box uses it too. The fix is to carry the override path from the local shown pose to the painted pose, as `SlotDep` does. When `toPose` is set, `sceneOverridePathOf` carries it only between two local boxes, which has the same problem.
- evidence: read (depFrame.ts `pathAsPainted` doc: "the unturned box of a node posed at `box` — where a painter draws, and where a pose override's path is given"; overridePath.test.ts has no composed-frame case)
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: override path frame not carried to painted pose when frames compose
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
