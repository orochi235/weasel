## A derived node drawn through an adapter with `composePose` but no `getWorldPose` derives from its dependencies' local poses
- where: packages/core/src/canvas/buildSceneLayer.ts:124 (withAdapterDerivedPaths)
- scenario: `buildSceneLayer` called with no `cfg.derivedPathOf` and no `cfg.toPose`, on a `HierarchicalAdapter` that declares `composePose` (a framed scene) but no `getWorldPose`, which the interface does not declare. The adapter goes to `adapterDerivedPathOf` as-is, and its `poseOf` falls back to `adapter.getPose`, the local pose. A connector whose endpoints sit inside a moved frame derives its path from where those endpoints would be with no frame, while the walk paints them composed. The `toPose` branch (`toPoseReads`) does fold the parent chain through `composeWorldPose`; the no-`toPose` branch should too. Reach is limited: `<SceneCanvas>` always fills `derivedPathOf`, and `buildSceneLayer` is not exported from a barrel (only its config type is).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: composition folded only on the toPose branch
- confidence: likely

## Files read
packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 1 findings, files read: 20 -->
