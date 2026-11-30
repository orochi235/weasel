## `doubleClickNames` is rebuilt on every render when the canvas has no routing kinds, which rebuilds the surface's view inputs each render
- where: packages/core/src/canvas/SceneCanvas/useScenePicking.ts:120 (useScenePicking)
- scenario: `<SceneCanvas routing={[]}>` (or any canvas whose `useNodeKinds` leaves `kindOfNode` undefined) → `kindOfNode ?? (() => undefined)` makes a new function each render, so the `doubleClickNames` memo misses every time; `useSurfaceViewInputs` (useSurfaceViewInputs.ts:25) keys on it and hands every declared view a new `SurfaceViewInputs` object on each canvas render, so anything a view keys on that object rebuilds per render. It should stay stable, as it does when routing is on.
- evidence: read (useNodeKinds.ts:30 returns `undefined` when `kindOf` is absent)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePicking.ts
- size: line
- cause: inline fallback inside memo deps
- confidence: sure

## Hover builds a declared view's pick view itself instead of using `declaredPickView`, which press picks use
- where: packages/core/src/canvas/SceneCanvas/useSceneChrome.ts:43 (useSceneHover)
- scenario: hover over a `<CanvasView>`: the pick view is built from `resolver.at(...).view` and `list().find(...)`, while a press routed to the same view goes through `declaredPickView` in useScenePickers.ts:63 (`reg.layer.resolvable(surface.view(), surface.dims())`). These are two definitions of "how a pick for view X sees the scene". If the resolver's camera and `resolvable`'s camera ever disagree (for example, a registered id missing from `list()`, where hover falls back to the bare `view` with no `viewId` and the surface's gates), hover highlights a different node than a press at the same point would pick.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneChrome.ts, packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: function
- cause: duplicated pick-view construction
- confidence: likely

## Files read
packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useSceneChrome.ts
packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts
packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
packages/core/src/canvas/SceneCanvas/useScenePickers.ts
packages/core/src/canvas/SceneCanvas/useScenePicking.ts
packages/core/src/canvas/SceneCanvas/useSceneRedrawSources.ts
packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
packages/core/src/canvas/SceneCanvas/useSceneWorkerSurface.ts
packages/core/src/canvas/SceneCanvas/useSelectionOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useSurfaceRouting.ts
packages/core/src/canvas/SceneCanvas/useSurfaceViewInputs.ts
packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts
packages/core/src/canvas/SceneCanvas/useViewportActions.ts
packages/core/src/canvas/SceneCanvas/useViewportWithoutView.ts
packages/core/src/canvas/SceneCanvas/viewportProp.ts
packages/core/src/canvas/SceneCanvas/workerProps.ts
packages/core/src/canvas/SceneCanvas/worldPointAt.ts

<!-- done: 2 findings, files read: 21 -->
