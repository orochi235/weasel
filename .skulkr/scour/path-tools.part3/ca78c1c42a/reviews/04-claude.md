## Snip's hover preview builds every other stroke's outline for every candidate before testing reach, so each pointer move is quadratic in the scene
- where: packages/path-tools/src/snip/snip.ts:28 (planSnip)
- scenario: Snip tool up over a scene of N paths, pointer moving over empty canvas. `snip.preview` runs `planSnip` on every hover move; for each of the N candidates, top down, it calls `strokesBesides(deps, target.id)`, which walks `renderOrderNodes()` and computes `nodeOutline` for every other mark, and only then asks `snipPathAt` whether the press is near `target`. A miss costs N×N outline builds per move (500 paths ≈ 250k outlines per mousemove), and the click and `enabled` pay the same. It should first find the strokes within `press.radius` of the press (cheap distance test or the pick index) and build the cutting outlines once, not once per candidate.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/snip/snip.ts, packages/path-tools/src/shared/scenePaths.ts
- size: function
- cause: cutter set rebuilt per candidate, reach not tested first
- confidence: likely

## A text face whose outlines fail to load leaves an unhandled rejection and is retried on every move
- where: packages/path-tools/src/shared/outlineSession.ts:63 (convertOne)
- scenario: A warp or path gesture reaches text whose font outline `load()` rejects (bad or missing font bytes). `void outline.load().finally(...)` rethrows the rejection from the `finally` promise, which nothing handles: an unhandled rejection per attempt. The node stays in `waiting`, so the next `convert()` (warp drag's `retarget` runs it on every move while `waiting()` is true) calls `applyCreateOutlines` again, gets `pending` again, and starts another failing load. It should catch the rejection, drop the node from `waiting`, and report it through `warnOutlines` like any other failure.
- evidence: read
- severity: low
- size: line
- cause: rejection not caught; failed load treated as still pending
- confidence: likely

## A `pin.drag` tuning never reaches a pin warp, because the warp is made by `pin.addPin`, which is tuned under its own id
- where: packages/path-tools/src/warp/useWarpTool.ts:62 (bindingsFor), packages/path-tools/src/warp/warpActions.ts:248 (createAddPinAction)
- scenario: `<SceneCanvas tune={{ 'pin.drag': { tolerance: 2 } }}>`. A fresh pin warp has no controls, so every pin warp starts from a click: `pin.addPin` runs with params `definedOf(settingsRef.current)`, tuned (if at all) under `'pin.addPin'`, and `warpTargets` stores tolerance 0.5. Later `pin.drag`s call `shapesWith` without `tuned`, so the held 0.5 stays. The handle layer resolves fresh settings through `actionParams('pin.drag', …)`, so the two paths answer "what tolerance does a new pin warp get" differently. addPin should resolve its settings through `actionParams('pin.drag', …)` the way the layer does (and declare `actionParams`).
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpActions.ts, packages/path-tools/src/warp/useWarpTool.ts
- size: function
- cause: fresh-warp settings resolved under two action ids
- confidence: likely

## Shape Builder's hover highlight goes stale while Shift is held, then a Shift-drag marquees under a highlighted face
- where: packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts:49 (bindings)
- scenario: Two paths selected, pointer over face A (highlighted), user holds Shift and moves to face B. The hover and leave bindings take only `alt: 'optional'`, so with Shift down no hover binding matches: `shapeBuilder.showFace` never runs and A stays highlighted (or highlights nothing new) while the pointer is elsewhere; a Shift-drag then runs `areaSelect` with A still drawn as if it would be taken. Hover should take `shift: 'optional'` too (it changes nothing), or clear the overlay. The Snip tool's hover bindings (`packages/path-tools/src/snip/useSnipTool.ts:51`, no mods at all) leave its piece preview stale the same way under any held modifier.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts, packages/path-tools/src/snip/useSnipTool.ts
- size: line
- cause: hover spec rejects modifiers it does not care about
- confidence: likely

## Shape Builder's drag commits with the Alt state of its last move, not of its release
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:136 (drag onEnd)
- scenario: The binding comment says Alt "can be pressed or let go mid-drag". User drags across faces, stops moving, presses Alt, releases the button without moving: `alt` was last set in `onMove`, so the commit merges (or deletes) the opposite of what the modifier held at release says. `onEnd` should read `_c.modifiers.alt`.
- evidence: read
- severity: low
- size: line
- cause: modifier read only on move
- confidence: likely

## Files read
packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts
packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts
packages/path-tools/src/shared/handBackOperands.ts
packages/path-tools/src/shared/outlineSession.ts
packages/path-tools/src/shared/scenePaths.ts
packages/path-tools/src/shared/strokeClickTool.ts
packages/path-tools/src/shared/testing/editHarness.ts
packages/path-tools/src/shared/testing/lastOperation.tsx
packages/path-tools/src/shared/testing/outlineScene.ts
packages/path-tools/src/slice/slice.ts
packages/path-tools/src/slice/slicePaths.ts
packages/path-tools/src/slice/slicePendingCut.ts
packages/path-tools/src/slice/slicePendingCutLayer.ts
packages/path-tools/src/slice/useSliceTool.ts
packages/path-tools/src/snip/piecePreview.ts
packages/path-tools/src/snip/snip.ts
packages/path-tools/src/snip/useSnipTool.ts
packages/path-tools/src/spiro/index.ts
packages/path-tools/src/spiro/spiroCommands.ts
packages/path-tools/src/spiro/spiroInsertPoint.ts
packages/path-tools/src/spiro/spiroMarkers.ts
packages/path-tools/src/spiro/spiroPreset.ts
packages/path-tools/src/spiro/spiroPreviewLayer.ts
packages/path-tools/src/spiro/spiroRepresentation.ts
packages/path-tools/src/spiro/spiroShape.ts
packages/path-tools/src/spiro/useSpiroTool.ts
packages/path-tools/src/toolSets.ts
packages/path-tools/src/tug/tugPath.ts
packages/path-tools/src/tug/useTugTool.ts
packages/path-tools/src/warp/pathWarp.ts
packages/path-tools/src/warp/useWarpTool.ts
packages/path-tools/src/warp/warpActions.ts
packages/path-tools/src/warp/warpHandles.ts
packages/path-tools/src/warp/warpParams.ts
packages/path-tools/src/warp/warpSelection.ts
packages/path-tools/src/warp/warpSettingsForm.ts
packages/path-tools/src/warp/warpTargets.ts

<!-- done: 5 findings, files read: 37 -->
