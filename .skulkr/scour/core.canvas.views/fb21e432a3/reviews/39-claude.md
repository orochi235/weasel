# Findings: core.canvas.part1_1

## `buildSceneLayer`'s `toPose` shim throws on a class adapter that uses `#private` fields
- where: packages/core/src/canvas/buildSceneLayer.ts:254 (buildSceneLayer, `draw`)
- scenario: a consumer passes a class-based `HierarchicalAdapter` that keeps its state in ES private fields, for example `class A { #nodes = …; getNode(id) { return this.#nodes[id]; } getChildren(id) { … this.#tree … } }`, and the slot config also sets `toPose`. `draw` wraps the adapter as `Object.create(a)` with only `getPose` overridden. `buildSceneTree` then calls `hierarchicalAdapter.getChildren(...)` / `getNode(...)` / `getLayers()` with `this` bound to the shim. The shim is not an instance carrying the private slots, so the first `this.#x` access throws `TypeError: Cannot read private member`. The whole scene layer fails to draw. Without `toPose` the same adapter works. The shim's own `getPose` calls `a.getNode` directly, so it works, but every inherited method breaks. The comment there says the shim exists so that "a class's prototype methods stay reachable". The test in `buildSceneLayer.adapters.test.ts` uses TypeScript `private`, which compiles to an ordinary property, so it does not catch this.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts, packages/core/src/canvas/buildSceneLayer.adapters.test.ts
- size: function
- cause: prototype-delegating wrapper rebinds `this` away from the instance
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
