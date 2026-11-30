## Snip's hover preview rebuilds every other stroke's outline once per candidate, on every pointer move
- where: packages/path-tools/src/snip/snip.ts:28 (planSnip)
- scenario: Snip tool up over a scene of N paths, pointer moving over empty canvas (the common case: no hit). `planSnip` runs on every hover move (useSnipTool's `snip.preview`), walks all N targets top-down, and for each calls `strokesBesides(deps, target.id)`, which walks the whole render order and builds `nodeOutline` for every other mark, before `snipPathAt` gets to test whether the press is anywhere near `target`. A miss therefore costs N×(N−1) outline builds per move: 500 paths means about 250,000 outline builds per mousemove, and the tool stalls. The obstacles should be built once per plan, or only for targets within reach of the press.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/snip/snip.ts, packages/path-tools/src/shared/scenePaths.ts
- size: function
- cause: per-candidate eager obstacle build
- confidence: sure

## The warp tools' `hookName` names hooks that do not exist
- where: packages/path-tools/src/warp/useWarpTool.ts:129 (useWarpTool)
- scenario: `hookName: \`use${kind[0].toUpperCase()}${kind.slice(1)}Tool\`` gives `usePlaneTool`, `useClothTool` and `usePinTool`. The exported hooks are `usePlaneWarpTool`, `useClothWarpTool` and `usePinWarpTool`. `ToolDef.hookName` is documented as "the export that builds this tool, as the kit barrel names it", so the inspector or debugging surface points at three exports that do not exist.
- evidence: read (routing/src/tools/routeTypes.ts:50)
- severity: low
- fix: packages/path-tools/src/warp/useWarpTool.ts
- size: line
- cause: hook name derived from kind, missing "Warp"
- confidence: sure

## Warp controls are laid out from the selection, but the warp actions act on `operands`
- where: packages/path-tools/src/warp/warpHandles.ts:73 (groupsOf)
- scenario: `groupsOf` takes its leaves from `state.selection`. `grabControl` and `warpTargets`, by way of `selectedWarpPaths`, and `pin.addPin` take theirs from `deps.operands`. On a canvas whose `operands` dep is not the selection (the case `handBackOperands` exists for), the handles show one set of paths and the drag warps another. Ordering matters as well: `splitByWarp` gives the parted id `${id}~${node.id}` to whichever split-off copy comes second, so the two orders can disagree on that id. A press then carries a `warpId` that `grabControl`'s filter (`t.held.id === scratch.warpId`) never finds, and the drag does nothing. One source should answer "what the warp works on" for both.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpHandles.ts, packages/path-tools/src/warp/warpSelection.ts
- size: function
- cause: two sources for the warp's operands
- confidence: likely

## A stroke-click tool with `radiusPx` set drops the params of its extra bindings
- where: packages/path-tools/src/shared/strokeClickTool.ts:63 (useStrokeClickTool)
- scenario: `opts: { ...bindingOptionsOf(b), ...params }`. When `options.radiusPx` is given, `params` is `{ params: () => ({ radiusPx }) }`, which replaces any `params` the extra binding already declared, rather than merging `radiusPx` into them. A tool built on `useStrokeClickTool` whose extra binding carries its own params (a mode, a kind) loses them as soon as the consumer sets a reach.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/strokeClickTool.ts
- size: line
- cause: shallow spread overwrites binding params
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

<!-- done: 4 findings, files read: 37 -->
