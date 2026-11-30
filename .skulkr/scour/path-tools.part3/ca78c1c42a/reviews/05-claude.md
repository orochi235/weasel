# Findings: path-tools.part3

## A face whose load rejects leaves an unhandled rejection and is reloaded on every later convert
- where: packages/path-tools/src/shared/outlineSession.ts:64 (outlineSession → convertOne)
- scenario: a warp/path gesture over text whose font fails to load (bad bytes, failed fetch). `void outline.load().finally(...)`: `finally` passes the rejection on, so each call raises an unhandled promise rejection. `loading` is cleared either way and the node stays in `waiting`, so the next `convert()` (every warp `onMove` via `retarget`) tries the conversion again, gets `pending` again, and starts another `load()` that rejects again. That is one unhandled rejection per pointer move, and the failure never reaches `notices`. `withOutlines` in createOutlinesAction.tsx uses `Promise.allSettled` for this same wait. What should happen: swallow the rejection, and on a failed load drop the node from `waiting` and warn once.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: function
- cause: `.finally` without a `.catch`, and no record that a load failed
- confidence: likely

## A stroke-click tool's extra bindings lose their own params when `radiusPx` is given
- where: packages/path-tools/src/shared/strokeClickTool.ts:63 (useStrokeClickTool)
- scenario: an extra binding with its own `opts.params` (e.g. `{ params: { mode: 'x' } }`), on a tool made with `radiusPx: 10`. `opts: { ...bindingOptionsOf(b), ...params }` replaces the binding's `params` with `() => ({ radiusPx })`, so the action never receives the binding's own params. Without `radiusPx` the params survive, so whether they arrive depends on an unrelated option. What should happen: merge the two param sets (resolve the binding's own params, then add `radiusPx`).
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/strokeClickTool.ts
- size: line
- cause: spread overwrites `params` key instead of merging
- confidence: sure

## Tug's Shape field says Shift swaps Straight and Arc, but under Eased Shift gives Straight
- where: packages/path-tools/src/tug/tugPath.ts:30 (TUG_PATH_PARAMS description)
- scenario: the user sets Shape to Eased and Shift-drags. `modeOf` maps `eased` with Shift to `'tangent'` (Straight). The panel text says "Shift during the drag swaps Straight and Arc", which says nothing about Eased, and reads as if Shift would give Arc there. The `TugPathParams` doc ("'tangent' over either curve") states the real behavior. What should happen: the user-facing description should match `modeOf`.
- evidence: read
- severity: low
- fix: packages/path-tools/src/tug/tugPath.ts
- size: line
- cause: description out of step with modeOf
- confidence: sure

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

<!-- done: 3 findings, files read: 37 -->
