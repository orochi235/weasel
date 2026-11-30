# Findings: path-tools.part3

## A new pin warp made by Add Pin ignores the tuned `pin.drag` settings that the layer and the drag use
- where: packages/path-tools/src/warp/useWarpTool.ts:61 (bindingsFor), packages/path-tools/src/warp/warpActions.ts:233 (createAddPinAction run)
- scenario: a consumer tunes `<SceneCanvas tune={{ 'pin.drag': { tolerance: 2 } }}>`. The handle layer reads its settings through `actionParams('pin.drag', …)`, and so does the drag (the dispatcher resolves its binding params through `paramsOf`). But a pin warp is almost always created by `pin.addPin`, since a fresh pin warp has no controls to drag. That click resolves params under `pin.addPin`, which has no params schema and no tuning, so `warpTargets(deps, 'pin', params, box)` makes the warp at the tool option's tolerance, or at the 0.5 default. The question "what is a new pin warp made with?" gets one answer in the layer and the drag, and another in the action that actually creates the warp. Add Pin should resolve its settings as `pin.drag`'s, as the layer does.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpActions.ts
- size: line
- cause: settings tuned under a different action id
- confidence: likely

## `useStrokeClickTool` replaces an extra binding's own `params` with `{ radiusPx }`
- where: packages/path-tools/src/shared/strokeClickTool.ts:63 (useStrokeClickTool)
- scenario: a tool passes `extras.bindings` where a binding carries `opts.params`, for example `{ params: { mode: 'x' } }`, and the tool is given a `radiusPx` option. Then `opts: { ...bindingOptionsOf(b), ...params }` overwrites the binding's `params` with the `radiusPx` thunk, and the action never sees `mode`. Without `radiusPx` the binding's params survive, so the option is dropped on one path only. No caller in the tree passes extra params yet (snip's hover bindings have none), so this is latent. The fix is to merge the two: resolve the binding's own params, then add `radiusPx`.
- evidence: read
- severity: low
- size: line
- cause: spread overwrites params key
- confidence: sure

## A `radiusPx` function rebuilds the stroke-click tool on every render
- where: packages/path-tools/src/shared/strokeClickTool.ts:66 (useStrokeClickTool memo deps)
- scenario: the option's doc invites `radiusPx: () => number`, read on every click. A caller writes `useSnipTool({ radiusPx: () => prefs.reach })` inline. Because `radiusPx` is in the `useMemo` deps, the tool is a new object on every render, and so are its bindings, so the canvas re-registers the tool each time its host renders. A function-valued option is meant to be read live, so it belongs behind `useLatest` rather than in the deps.
- evidence: read
- severity: low
- size: function
- cause: live-read thunk in memo deps
- confidence: sure

## Shape Builder's highlighted face goes stale while Shift is held
- where: packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts:50 (bindings)
- scenario: with two paths selected, the user hovers a face, so it is highlighted, then holds Shift and moves across other faces. The hover binding allows only `alt: 'optional'`, and a spec without `mods` matches only unmodified input, so no hover with Shift held reaches `shapeBuilder.showFace`. The old face stays drawn under the pointer as it moves. A Shift-drag, which goes to `areaSelect`, also starts with that face still showing. The hover and leave bindings should accept `shift: 'optional'`, or Shift-hover should clear the overlay.
- evidence: read
- severity: low
- size: line
- cause: hover spec omits shift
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

<!-- done: 4 findings, files read: 37 -->
