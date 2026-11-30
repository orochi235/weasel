## A composing adapter with no `getWorldPose` derives paths from its dependencies' local poses, while the walk paints them composed
- where: packages/core/src/canvas/buildSceneLayer.ts:126 (withAdapterDerivedPaths)
- scenario: `buildSceneLayer` called with a `HierarchicalAdapter` that has `composePose` (children store poses local to a framed parent) but no `getWorldPose`, which `HierarchicalAdapter` does not declare, and with no `cfg.toPose` or `cfg.derivedPathOf`. `withAdapterDerivedPaths` hands the raw adapter to `adapterDerivedPathOf`, whose `poseOf` falls back to `adapter.getPose` (the local pose). `buildSceneTree` meanwhile folds each node's pose up its parents with `composePose`. So an edge or boolean whose operand sits inside a moved frame derives its path from the operand's local pose and draws offset from where the operand is painted. The `cfg.toPose` branch (`toPoseReads`) already composes through `composeWorldPose`, so the same adapter gives different derived paths depending on whether `toPose` is set. Fix: route the no-`toPose` case through the same composing reads when `adapter.composePose` exists and `getWorldPose` does not.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: compose fold only applied on the toPose branch
- confidence: likely

## `<DrawCanvas>`'s screen-space `background` is painted under the view matrix, so a world-unit gradient background moves with `view`
- where: packages/core/src/canvas/DrawCanvas.tsx:80 (DrawCanvas paint)
- scenario: `background` is documented as filling the surface "in screen space". `paint` builds it with `backgroundFillCommands` outside the view group, then calls `lease.paint(el, commands, view, …)`. `lease.paint` passes `viewToMat3(view)` to `renderer.render` as the frame's view matrix, which `WeaselRenderer.render` reads only for `units: 'world'` gradients. So a `background` gradient with `units: 'world'` is resolved through `view` and pans and zooms with the content, instead of staying fixed to the surface like every other background paint.
- evidence: read
- severity: low
- size: line
- cause: one view matrix for both screen and world parts of the frame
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

<!-- done: 2 findings, files read: 20 -->
