## adapterPickSource ignores layer locks, so nodes on a locked layer stay pickable
- where: packages/core/src/canvas/adapterPickSource.ts:62 (adapterPickSource → order/visit)
- scenario: a consumer with no `Scene` passes an adapter whose `getLayers()` reports `{ id: 'bg', visible: true, locked: true }`. A node tagged `layer: 'bg'` with no `locked` flag of its own goes into `out` and never into `nextLocked`, because `isLocked` is only `lockedAbove || node.locked === true`. So `isLocked` answers false, and a click selects and drags a node on a locked layer. `nodeGates` (which this source's doc says it matches: "a node is locked … as `nodeGates` locks") also locks a node whose layer is locked, unless the node is page structure (`nodeGates.ts:95`, `:201`). `PickAdapter.getLayers` doesn't even declare `locked`, so the field is never read.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: layer lock missing from the adapter walk's lock rule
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

<!-- done: 1 findings, files read: 20 -->
