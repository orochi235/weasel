## buildSceneLayer's `toPose` shim spreads the adapter, dropping prototype methods and rebinding `this`
- where: packages/core/src/canvas/buildSceneLayer.ts:225 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: a consumer calls `buildSceneLayer`/`buildSceneLayers` with `cfg.toPose` set and an adapter that is a class instance, with methods on its prototype or `#private` state. `{ ...a, getPose }` copies only own enumerable properties, so `getLayers`, `getChildren` and `getNode` are missing from the shim and `buildSceneTree` throws on `adapter.getLayers()` (buildSceneTree.ts:170). Even with own-property methods, `adapter.composePose?.bind(adapter)` binds to the spread copy, so a method that reads `this`'s private fields throws. Without `toPose` the same adapter works. The shim should forward to the original adapter, e.g. `Object.create(a)` with `getPose` overridden, or an explicit wrapper that delegates each method bound to `a`. `toPoseReads` in the same file already binds to the original.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: object spread of an adapter instance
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
