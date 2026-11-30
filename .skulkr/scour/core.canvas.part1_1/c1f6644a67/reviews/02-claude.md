## buildSceneLayer's `toPose` shim spreads the adapter, dropping prototype methods of a class-based adapter
- where: packages/core/src/canvas/buildSceneLayer.ts:228 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: a consumer passes `buildSceneLayer` a `HierarchicalAdapter` implemented as a class instance (methods on the prototype) together with `cfg.toPose`. `{ ...a, getPose }` copies only own enumerable properties, so `getChildren`, `getNode`, `getLayers`, `composePose`, `childFrame` are missing on the shim; `buildSceneTree` then calls `hierarchicalAdapter.getChildren(...)` and throws (or silently skips composition because `composePose` is undefined). Without `toPose` the same adapter works. `toPoseReads` in the same file already binds methods (`composePose?.bind(adapter)`) instead of spreading, so the two paths answer the same question differently.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: object spread over an adapter instead of a prototype-preserving wrapper (`Object.create(a)` + override)
- confidence: likely

## PickHud and CursorCoordsHud go stale when the view changes without a pointer move
- where: packages/core/src/canvas/PickHud.tsx:69 (PickHud, `onMove` effect); packages/core/src/canvas/CursorCoordsHud.tsx:95
- scenario: hold the pointer still over the canvas and zoom with the keyboard, pan with inertia, or let an animated camera move. Both HUDs compute world coords / picked ids only on `document` pointermove, so the readout keeps the pre-move world point and id list until the mouse moves, disagreeing with what the canvas now shows under the cursor. A debugging HUD whose stated purpose is coordinate reconciliation reports wrong numbers in exactly that case.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/CursorCoordsHud.tsx
- size: function
- cause: recompute keyed only to pointermove, not to view changes (`subscribeView` / frame)
- confidence: sure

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
