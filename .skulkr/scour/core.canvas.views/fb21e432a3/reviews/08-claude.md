## adapterPickSource picks nodes on a locked layer, which nodeGates treats as locked
- where: packages/core/src/canvas/adapterPickSource.ts:63 (adapterPickSource.order / isLocked)
- scenario: an adapter whose `getLayers()` reports a layer `{ id: 'bg', visible: true, locked: true }` holds node `a` with no `locked` of its own → `isLocked(a)` answers false and the walk lets it be picked and dragged; a `Scene`-backed source answers the same node locked, because `nodeGates`/`isNodeLocked` lock every non-page node on a locked layer (`core/scene/nodeGates.ts:93-95`, `:198-201`). The module comment promises it "locks as `nodeGates` locks". The same layer table is already read for `visible`, so lock is one decision answered two ways.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts (read `locked` off `getLayers()` beside `visible`, seed `lockedAbove` per node from its layer, skip page structure as nodeGates does)
- size: function
- cause: layer lock flag not read
- confidence: likely

## watchThemeOf keeps watching the first element's ancestors after the ref moves to a new element
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed(fn)` is subscribed once, while `ref.current` is canvas A. Later the surface swaps its `<canvas>` (e.g. the `worker` prop toggles, so `CanvasSurface` mounts a `WorkerCanvasStack` instead of the single `SurfaceCanvas`), and `ref.current` becomes canvas B under a different wrapper. `target` was fixed to A at the first call, so the observer still watches A's detached ancestor chain: a `data-wzl-theme`/`class` change on B's new wrapper is never heard, and the entered-group frame color stays stale until something else repaints it. `el` is only re-read while `target === null`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never re-read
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
