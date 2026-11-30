## Scene layer's `toPose` shim spreads the adapter, dropping prototype methods the derived-path path keeps
- where: packages/core/src/canvas/buildSceneLayer.ts:243 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: a slot with `cfg.toPose` over an adapter that is a class instance (methods on the prototype: `getChildren`, `getLayers`, `composePose`, `childFrame`). `{ ...a, getPose }` copies own properties only, so `buildSceneTree` gets an object with no `getChildren` (throws) or no `composePose` (children painted at local poses, uncomposed). The same file's `toPoseReads` (line 172) reads the adapter through `adapter.getNode(...)` / `composePose?.bind(adapter)` and works on the same adapter, so derived paths and clips compose while the paint does not — one decision answered two ways.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: object spread of an adapter instead of a delegating wrapper
- confidence: likely

## `<GestureReason>` places the surface's reason through the bare 2D view, ignoring the canvas's own `clientToWorld`
- where: packages/core/src/canvas/GestureReason.tsx:47 (GestureReason, surface source `toCanvas`)
- scenario: a `<SceneCanvas>` whose routing converts client points some other way (a `clientToWorld` prop for a CSS-transformed canvas or a 3D host). The dispatcher's `reason.at` is in that conversion's world, but the tag is placed with `worldToScreen(viewToTransform(viewRef.current))` + `canvasToClient`, so it lands away from the pointer. `CursorCoordsHud` and `PickHud` take a `toWorld` override for exactly this case; `GestureReason` has no equivalent and `SceneCanvas.tsx:173` passes only `viewRef`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx, packages/core/src/canvas/SceneCanvas.tsx
- size: function
- cause: placement hard-wires the default view transform
- confidence: likely

## Dev HUDs' world readout and pick list go stale when the view moves under a still pointer
- where: packages/core/src/canvas/CursorCoordsHud.tsx:96 (onMove), packages/core/src/canvas/PickHud.tsx:63 (onMove)
- scenario: hold the pointer still and wheel-zoom or keyboard-pan. Both HUDs recompute only on `document` `pointermove`, so `world` and the `pickEvery` list keep showing the pre-zoom point/ids until the pointer moves, disagreeing with what a click would hit — the thing they exist to debug.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/CursorCoordsHud.tsx, packages/core/src/canvas/PickHud.tsx
- size: function
- cause: no subscription to view changes; last client point not retained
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

<!-- done: 3 findings, files read: 20 -->
