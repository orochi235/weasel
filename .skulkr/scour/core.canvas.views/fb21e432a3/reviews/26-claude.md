## A bare adapter's pick order ignores scene-layer order, so a node on a higher layer is picked beneath one it paints over
- where: packages/core/src/canvas/adapterPickSource.ts:58 (adapterPickSource, order)
- scenario: an adapter whose `getLayers()` returns `[base, ui]` and whose root children are `[a (layer ui), b (layer base)]`, the two overlapping. `buildSceneLayers` paints one render layer per scene layer in `getLayers()` order, so `a` (ui) is drawn over `b`. `order()` walks the tree depth-first and returns `[a, b]`, and `pickWalk` treats that order as back-to-front (it uses `src.order()` as given; `pickWalk.ts:242`). So a click on the overlap selects `b`, the node underneath. It should select `a`, the node on top. The doc comment's "same back-to-front order `renderOrderNodes` produces for a single layer" covers only the single-layer case. A view's `layerOrder` reordering layers is ignored the same way.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: tree order used as z-order across layers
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
