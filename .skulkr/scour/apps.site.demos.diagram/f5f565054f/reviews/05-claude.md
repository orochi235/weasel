# Findings: apps.site.demos.part1_2

No defects I would defend to a fixer. Checked against the kit where a demo's correctness depends on it:

- `D3SortableDemo`: `transition().end()` never rejects (`packages/d3/src/transitionProgress.ts`), and an interrupted run emits `interrupt` while its replacement's `end` clears `animating`.
- `ContextMenuDemo`: a `MenuDef` with no `when` opens only by id (`packages/routing/src/menus/pickMenu.ts:48`), so `demo.row` does not take canvas right-clicks. A right-click on an unselected body selects it and reports `selected-body` (`packages/core/src/interactions/actions/defaults/contextMenu.ts:47`). `scene.nodes` holds only nodes, so the row list shows no layers.
- `CustomShaderDemo`: any layer's `subscribe` requests a redraw of the whole stack (`packages/core/src/canvas/useLayerStack.ts:95`), so the Voronoi seeds repaint mid-drag even under `?frozenTime`.
- `CursorDemo`: `assetOf` matches `cursorFor`'s `url("…") x y, fallback` format (`packages/cursor/src/bake.ts:147`), and `resolveCursor`'s tier depends only on size.
- `DiagramDropDemo`: `NodeMove.parent` is `undefined` for an unchanged parent and `null` for the root (`packages/diagram/src/sceneSync.ts:24`), which is how `onMove` reads it.
- `ColorMatrixDemo`: `hueRotate` matches the standard feColorMatrix hue-rotate coefficients.

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx
apps/site/demos/DiagramLiveDemo.tsx

<!-- done: 0 findings, files read: 28 -->
