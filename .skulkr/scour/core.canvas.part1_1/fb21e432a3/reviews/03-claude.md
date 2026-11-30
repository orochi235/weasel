# Findings: core.canvas.part1_1

## `buildSceneLayer`'s `objects` path culls a node by its full-paint box even when LOD draws it at a coarser rung
- where: packages/core/src/canvas/buildSceneLayer.ts:266 (buildSceneLayer, `draw`, `cfg.objects` loop)
- scenario: slot with `objects`, `cull: true` (or a tile bake, where `culls(dims)` is always true), and a node whose painter has a `ladder` / node with `lod`, zoomed out so `lod.pick` returns a coarser rung (one that draws a stand-in in place of the full paint). The loop runs `if (culled?.(obj, at)) continue;` for every rung, so the node is dropped whenever its full-paint `paintBounds` misses the view, even though the stand-in it would paint reaches the screen. `buildSceneTree` (buildSceneTree.ts:253-255) applies the cull only when `pick === null || pick.rung === 'full'` ("The cull bounds the full paint, not a coarser rung's"). One decision, two answers: the adapter-tree path paints the stand-in, the `objects` path drops it.
- evidence: read (buildSceneLayer.ts objects loop vs buildSceneTree.ts `cullable`)
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: cull gate not conditioned on rung, duplicated walk logic
- confidence: likely

## `buildSceneLayer`'s `objects` path picks a node's LOD rung from its undrawn pose, the tree path from its drawn pose
- where: packages/core/src/canvas/buildSceneLayer.ts:263 (buildSceneLayer, `draw`, `cfg.objects` loop)
- scenario: slot with `objects` and a `drawnPose` (a scene's quantize rule). The loop calls `lod.pick(obj, pose, view)` with `pose = toPose(obj)`, then culls and paints at `at = drawnAt(obj, pose)`. `buildSceneTree` uses one pose for "its rung, its cull, its paint and its clip" (`lod.pick(node, drawn, v)`, buildSceneTree.ts:248-251). A node whose drawn size sits across a rung threshold from its stored size gets a different rung (and a different hysteresis record in `lodState`) in an `objects` slot than in the tree path for the same node.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: rung picked before drawn pose is computed
- confidence: likely

## `<PickHud>` names the surface's pick, not the click's, while the pointer is over a `<CanvasView>`
- where: packages/core/src/canvas/PickHud.tsx:59 (PickHud, `useHudPointer` callback)
- scenario: a `<SceneCanvas pickHud>` with an inset `<CanvasView>` (own camera). Pointer over the inset: `useHudPointer` converts the client point through the surface's `viewRef`, and `pickEvery(world)` / `pickBest(world)` are `picking.pickEveryIn` / `pickBestIn` called with no `viewId` (SceneCanvas.tsx DevHuds props), so the list and the bold "the id this point would select on a bare click" are the surface camera's hit. A click there routes to the view and picks through its camera (`pickEveryIn(world, viewId)`), so the HUD lists nodes the click will not land on, and misses the one it will.
- evidence: read (PickHud.tsx, useHudPointer.ts, useScenePickers.ts `askedBy`)
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/SceneCanvas/DevHuds.tsx
- size: function
- cause: HUD ignores view registry routing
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
