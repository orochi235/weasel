# Findings: core.canvas.part1_1

## adapterPickSource copies a node with object spread, dropping getter-defined fields the walk gates on
- where: packages/core/src/canvas/adapterPickSource.ts:46 (nodeOf)
- scenario: a `SelectAdapter` whose `getNode` returns class instances (or objects whose `hidden`/`locked`/`consumesChildren`/`layer` are prototype getters) → `{ ...raw, id, pose }` copies own enumerable properties only, so `hidesSubtree(node)`, `node.locked`, `node.consumesChildren` and the candidate's `layer` read `undefined`: hidden subtrees and locked nodes are picked, and consumed children are walked. The paint side (`buildSceneLayer`) deliberately keeps prototype methods reachable (`Object.create(a)`), so picking and painting disagree for the same adapter.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: object spread of an adapter-owned node
- confidence: likely

## watchThemeOf stops re-reading the element once it has found one, so a replaced canvas element keeps the old element's scope
- where: packages/core/src/canvas/accentColor.ts:85 (watchThemeOf)
- scenario: `useChromeColor`'s `changed` watcher is started while `ref.current` is canvas A; the canvas element is then replaced (e.g. `<Canvas>` toggling `worker`, which swaps a single `SurfaceCanvas` for a `WorkerCanvasStack`, or a remount under a different host). `target` is only re-read while it is `null`, so the observer keeps watching A's ancestor chain; a theme attribute or inline custom property changed on an ancestor only the new element sits under is never heard, and the entered-group frame color stays stale until something else repaints with a fresh read.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never revalidated
- confidence: likely

## recordDebug dereferences the pose unguarded, so a debug sink throws on a missing pose
- where: packages/core/src/canvas/buildSceneLayer.ts:283 (recordDebug)
- scenario: debug overlay on (`debugSinkFrom(data)` non-null) with an adapter whose `getPose` answers `undefined`/`null` for a node (or a `toPose` that does) → `(pose as { x?: number }).x` throws a TypeError inside the layer's `draw`, killing the whole frame, where without the debug sink the painter is only asked to draw it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: no null guard on pose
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
