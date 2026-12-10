# Findings: apps.site.demos.part1_2

No defects I would defend to a fixer. Candidates checked and cleared:

- D3SortableDemo: `.on('end')` fires once per transition, not once per item (`packages/d3/src/exit.test.ts:146`), and an interrupted transition settles `end()` rather than rejecting it (`interrupt.test.ts:92`). So `animating` clears when the last bar lands, and pressing quickly throws no unhandled rejection.
- DiagramDropDemo `onMove`: `NodeMove.parent` is `undefined` when the parent is unchanged and `null` at the root (`packages/diagram/src/sceneSync.ts:24`), so the out/into/shelf filters treat both cases correctly.
- ColorMatrixDemo `hueRotate`: every coefficient matches the SVG feColorMatrix hueRotate matrix.
- CursorDemo `assetOf`: `cursorFor` returns `url("<uri>") hx hy, <fallback>` (`packages/cursor/src/bake.ts:147`), so the slice pulls out the URI.
- DevtoolsDemo: the in-page transport holds a hook connection only between the panel's yo and bye messages (`packages/devtools/src/inPageTransport.ts`), and no listener is left behind.
- DiagramDataDemo: the comment that K2,2 cannot avoid one crossing in two layers is correct.
- DiagramDropDemo `dataOf`: the row's box pads each side by 20 px for every row length.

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
