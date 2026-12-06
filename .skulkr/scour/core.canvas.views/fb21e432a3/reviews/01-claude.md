## adapterPickSource copies every node per walk, so every per-node pick memo misses on every query
- where: packages/core/src/canvas/adapterPickSource.ts:45 (nodeOf)
- scenario: A consumer with a bare `SelectAdapter` (no `Scene`) moves the pointer over many path or shape nodes. Each `order()` call builds `{ ...raw, id, pose }`, a new object for every node. `nodeMemo` keys its `MEMO` WeakMap on the node object (`core/scene/nodeMemo.ts:94`), so `findNodeShape`, `findShapeSilhouette` and `trimmedOutlineOf` (NodeShape.ts) all miss. Every pick rebuilds every candidate's painter match, silhouette and trimmed outline. It should hit the memo while the adapter's node and data are unchanged. The output is still correct, but the per-pointer-move cost scales with the scene instead of with what changed, and each walk leaves garbage behind.
- evidence: read (nodeMemo keys on the node reference; nodeOf spreads a fresh object per call)
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: candidate is a fresh spread, not the adapter's node
- confidence: likely

## adapterPickSource's tree walk has no cycle guard, though parentsOf has one
- where: packages/core/src/canvas/adapterPickSource.ts:58 (order / visit)
- scenario: An adapter whose `getChildren` reports a cycle (A lists B, B lists A, for example during a reparent the consumer applies in two steps) recurses until the stack overflows on the next pick. `parentsOf` guards the same chain with `seen`, so the code answers "can the tree cycle?" two different ways.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: missing visited set in visit
- confidence: sure

## watchThemeOf keeps watching the first element it found, after the canvas element is replaced
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: `useChromeColor(...).changed` is subscribed while the canvas holds one element. The canvas element is then replaced: toggling `<SceneCanvas worker>` swaps `CanvasSurface` between a bare `SurfaceCanvas` and a `WorkerCanvasStack`, which mounts a new `<canvas>` under a different parent. `target` is fixed once it is non-null, so the observers stay on the old element's ancestor chain. A theme change on the new element's own ancestors (a `data-wzl-theme` wrapper, for example) is not heard, and the entered-group frame color stays stale until something else repaints it. The function should re-read `el()` when the watched element has detached. The same applies when the canvas is moved under a new themed ancestor.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, never re-resolved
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

<!-- done: 3 findings, files read: 20 -->
