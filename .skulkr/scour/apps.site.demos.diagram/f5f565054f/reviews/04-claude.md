# Findings: apps.site.demos.part1_2

No defects I would defend to the fixer. Candidates checked against the code and set aside:

- DiagramDropDemo `onMove`: `parent: null` (root) counts as "out of the row" and `undefined` as "no reparent" (consistent with `NodeMove` in packages/diagram tests); shelf filter agrees.
- ContextMenuDemo `demo.row` with no `when`: `pickMenu` skips defs without `when` (packages/routing/src/menus/pickMenu.ts:48), so it never leaks into the canvas menu.
- D3SortableDemo `on('end')`: fires once every item finishes; interruption emits `interrupt`, not `end` (packages/d3/src/types.ts:105).
- CustomShaderDemo Voronoi with `subscribe: false` seeds: the shader layer has no `deps`, so it rebuilds every frame the canvas paints, seed drags included (packages/core/src/core/layers/render.ts:76).
- DebugOverlayDemo snapshot background `#6a6a6a` matches `.ckd-canvas` (apps/site/canvas-kit-demo.css:296).
- CursorDemo `assetOf`: the baked URI is `encodeURIComponent`-encoded, so `") ` cannot occur inside it (packages/cursor/src/bake.ts:146).
- ColorMatrixDemo `hueRotate`: every entry matches the standard SVG hue-rotate matrix.
- CurveLabDemo probe effect: `registerProbe` returns a disposer (packages/core/src/test-hook/types.ts:29).
- CurvatureCombLabDemo `S_CURVE`: handles at both inner anchors are collinear, as the comment claims.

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
