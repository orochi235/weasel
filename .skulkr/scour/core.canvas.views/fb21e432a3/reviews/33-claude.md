# Findings: core.canvas.part1_1

## GestureReason places a `<CanvasView>`'s reason through the canvas rect even when the surface converts client points through its own `clientToWorld`
- where: packages/core/src/canvas/GestureReason.tsx:76 (GestureReason, the registry-view `sources.push`)
- scenario: A `<SceneCanvas clientToWorld={…}>` (a CSS-transformed or 3D-hosted surface) with a `<CanvasView>` inside it. A drag in the view that publishes a `reason` overlay. The view's client→world map goes through `surfaceLocal`, which calls the surface's custom `clientToWorld` (viewRegistry.tsx:81). But GestureReason puts that view's reason at `canvasToClient(canvas, r.worldToCanvas(...))`, which uses the plain layout box. So under the transform the tag lands away from the pointer. `atPointer` exists to cover exactly this case, but it is applied only to the surface's own dispatcher source. The view sources should also follow the pointer when `atPointer` is set.
- evidence: read (GestureReason.tsx:70-76, useViewClientMaps.ts:24-40, viewRegistry.tsx:75-83)
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: line
- cause: atPointer fallback applied to the surface source only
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
