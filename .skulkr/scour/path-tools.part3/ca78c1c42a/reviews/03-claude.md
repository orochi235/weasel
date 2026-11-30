## A warp (or pin) begun on text does nothing when `operands` is not the selection: converted text is never handed back to `operands`
- where: packages/path-tools/src/shared/outlineSession.ts:59 (convertOne)
- scenario: a host supplies `operands` as a fixed list (which `OperandsDep` allows: "a fixed list holds them in its place") holding a text node, and the user drags a fresh Plane/Cloth Warp control or Pin-clicks. `beginOnText` → `session.convert()` → `applyCreateOutlines` replaces the text, but only updates the adapter's *selection* (`replaceWithPaths(adapter, sel, …)`); `operands` still holds the deleted text id. `warpTargets` → `selectedWarpPaths(deps)` reads `operands`, finds no paths, so `grabControl` gets no targets, `warp` is null (session no longer waiting), and it cancels: the drag does nothing. `retarget` has the same gap (`session.convert().length > 0` but `targetsNow()` still reads stale operands). shapeBuilder solves this exact case with `handBackOperands`; the outline session doesn't.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: line
- cause: conversion results not handed back to operands
- confidence: likely

## A face whose outline load rejects leaves an unhandled promise rejection, retried on every move
- where: packages/path-tools/src/shared/outlineSession.ts:65 (convertOne)
- scenario: text in a family whose outline `load()` rejects (bad font bytes, network failure). `void (outline.load()).finally(() => loading.delete(id))` — `.finally` passes the rejection through, so the `void`ed promise rejects with no handler (unhandled rejection reported). The id then leaves `loading` but stays in `waiting`, so the next `convert()` (each warp move via `retarget`) calls `applyCreateOutlines` again, gets `pending` again, and kicks off another rejected load: one unhandled rejection per pointer move, and the session never warns through `notices`. It should catch the rejection and drop the id from `waiting` with a warning.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: line
- cause: `.finally` without `.catch` on a voided promise
- confidence: likely

## Warp controls are laid out from the selection, but the warp actions act on `operands`
- where: packages/path-tools/src/warp/warpHandles.ts:77 (groupsOf)
- scenario: `groupsOf` builds control groups from `state.selection`, while `<kind>.drag`, `pin.addPin` and `grabControl` build targets from `deps.operands` (`selectedWarpLeaves`/`selectedWarpPaths`). With a host whose `operands` differ from the selection, the controls are drawn around one set of paths and the drag moves another (or, when the scratch's `warpId` is not among the operands' warps, `targetsNow()` is empty and the drag silently does nothing). One decision — what the warp is over — answered two ways.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpHandles.ts, packages/path-tools/src/warp/useWarpTool.ts
- size: function
- cause: layer reads selection, actions read operands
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

<!-- done: 3 findings, files read: 37 -->
