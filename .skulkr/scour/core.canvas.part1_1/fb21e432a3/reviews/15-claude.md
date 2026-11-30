# Findings: core.canvas.part1_1

## adapterPickSource ignores locked layers, so nodes on a locked layer stay pickable
- where: packages/core/src/canvas/adapterPickSource.ts:59 (adapterPickSource.order)
- scenario: an adapter whose `getLayers()` reports a layer `{ id, visible: true, locked: true }`. `isLocked` counts only `node.locked === true` on the node and its ancestors. `nodeGates` (core/scene/nodeGates.ts:92-95) also locks every non-page-structure node on a locked layer. So the same tree is locked when picked through a `Scene` and unlocked when picked through a bare adapter. The header says it locks "as `nodeGates` locks".
- evidence: read (nodeGates.ts lines 92-95, 198-201; PickAdapter.getLayers is typed `{ id; visible }` only)
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: layer lock flag not read; lock rule answered two ways
- confidence: likely

## toPose shim built with Object.create breaks adapters that use private fields or write to `this`
- where: packages/core/src/canvas/buildSceneLayer.ts:244 (buildSceneLayer draw, hierarchicalAdapter)
- scenario: with `cfg.toPose` set, a new `Object.create(a)` object stands in for the adapter on every draw, and every adapter method runs with `this` set to that object. A class adapter with `#private` fields throws `TypeError: Cannot read private member` on its first `getChildren`/`getLayers` call. One that caches in `this.x = …` writes the cache onto the throwaway shim, so the cache is lost on every frame. The comment says the shim keeps prototype methods reachable, but they still run against the wrong receiver. The fix is a wrapper that forwards each call bound to `a`.
- evidence: read
- severity: low
- size: line
- cause: prototype shim changes method receiver
- confidence: likely

## A watched theme scope is fixed at the first element seen; reparenting or replacing the element goes unheard
- where: packages/core/src/canvas/accentColor.ts:75 (watchThemeOf)
- scenario: `el()` is read once at subscribe time, and again only while it answers null. Then the observer watches that element's ancestor chain for good. Two ways to lose updates:
  - The canvas element is replaced (a new `<canvas>` mounts behind the same ref, e.g. switching worker mode or `paintInto`).
  - The canvas moves under a different themed ancestor.
  
  After either, theme changes on the new chain never fire `fn`, so chrome painted with `useChromeColor` (the entered-group frame color) keeps the old color until something else triggers a repaint with a fresh read.
- evidence: read
- severity: low
- size: function
- cause: scope captured once, never re-resolved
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
