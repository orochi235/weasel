## adapterPickSource ignores layer locks, so a bare adapter's select tool picks nodes on a locked layer
- where: packages/core/src/canvas/adapterPickSource.ts:62 (adapterPickSource.order / isLocked)
- scenario: a `SelectAdapter` whose `getLayers()` reports `{ id: 'bg', visible: true, locked: true }` (e.g. one passing a scene's layers through) and a node on `bg` with no `locked` of its own. `useSelectTool`'s default `adapterPickEvery` walks this source; `isLocked` reads only `node.locked` and ancestors, so the node is picked, selected and draggable. The scene-backed source (`scenePickSource.ts:150`, `nodeGates.locked`) counts a locked layer, as `nodeGates` documents ("sits on a locked layer"), and this file's own docblock claims to lock "as `nodeGates` locks". The two sources answer the lock question differently.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: layer `locked` flag not read; `PickAdapter.getLayers` type omits it
- confidence: likely

## watchThemeOf keeps watching the first element's ancestor chain after the canvas element is replaced
- where: packages/core/src/canvas/accentColor.ts:73 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed` reads `ref.current` once. If the canvas element is replaced while the watch is live (e.g. `<Canvas>` toggling `worker`, which swaps `SurfaceCanvas` for `WorkerCanvasStack`, or a reparent into another themed host), the observer still watches the old element's scope. A theme attribute set on the new element's own ancestors is never heard, so `read()` (which reads the new element live) is not reasked and the entered-group frame keeps the stale color until something else repaints/re-subscribes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, never re-resolved after it is found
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
