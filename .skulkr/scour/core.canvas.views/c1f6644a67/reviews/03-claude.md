## `toPose` shim spreads the adapter, dropping prototype methods of a class-based adapter
- where: packages/core/src/canvas/buildSceneLayer.ts:229 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: a consumer passes `toPose` together with an adapter that is a class instance (methods `getChildren`, `getNode`, `getLayers`, `composePose`, `childFrame` on the prototype). `{ ...a, getPose }` copies only own enumerable properties, so the object handed to `buildSceneTree` has no `getChildren` and throws on the first draw; private-field (`#x`) adapters lose their brand too. The same file's `toPoseReads` already guards against this (`adapter.composePose?.bind(adapter)`, explicit `getNode`/`getChildren` wrappers), so the two paths answer "how to wrap an adapter" differently. Should wrap by delegation (a prototype-linked object, `Object.create(a)` with an own `getPose`, or explicit bound wrappers) rather than spread.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: object spread of an adapter instance
- confidence: likely

## A tile source's `bounds` method is passed unbound
- where: packages/core/src/canvas/buildSceneLayer.ts:298 (buildSceneLayers)
- scenario: `bounds: opts.bounds ?? source!.bounds` lifts the method off the object `tileSourceFor` returned; a source implemented as a class (or any object whose `bounds()` reads `this`) throws or reads `undefined` when the tile pyramid calls it. Should be `() => source.bounds()`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: method extracted without binding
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
