# path-tools.part3 findings

## Warp tools report hook names that do not exist (`usePlaneTool`, `useClothTool`, `usePinTool`)
- where: packages/path-tools/src/warp/useWarpTool.ts:144 (useWarpTool)
- scenario: `hookName` is built as `use${Kind}Tool` from the kind id, so `usePlaneWarpTool()` gives a def whose `hookName` is `usePlaneTool`. The same happens for cloth (`useClothTool`) and pin (`usePinTool`). Introspection (`Tool.def.hookName`, devtools, docs listings) names hooks the package does not export. It should say `usePlaneWarpTool` / `useClothWarpTool` / `usePinWarpTool`.
- evidence: read
- severity: low
- size: line
- cause: hook name derived from tool id rather than the exported hook
- confidence: sure

## `useStrokeClickTool` builds a new Tool on every render when `radiusPx` is given as a function
- where: packages/path-tools/src/shared/strokeClickTool.ts:66 (useStrokeClickTool)
- scenario: `radiusPx` may be `() => number` and is documented as "Read on every click", which invites `useSnipTool({ radiusPx: () => pref.get() })`. Because `radiusPx` is in the `useMemo` deps, every render with an inline function makes a new `defineTool` result. The canvas then sees a new tool identity each render and re-registers its bindings. A thunk that is read lazily should go through a ref (`useLatest`), as `useShapeBuilderTool` and `useWarpTool` do, so the tool stays stable.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/strokeClickTool.ts
- size: function
- cause: thunk option used as a memo dependency
- confidence: likely

## Pin Warp: tuning `pin.drag`'s tolerance never reaches a new pin warp
- where: packages/path-tools/src/warp/warpActions.ts:262 (createAddPinAction run)
- scenario: a drag uses its settings only to make a fresh warp (`grabControl` → `freshWarp`). A fresh pin warp has no pins, so it has no controls to drag, and every pin warp is created by `pin.addPin` instead. `pin.addPin` reads only its own binding params (`{ tolerance: options.tolerance }`) and its own tune entry. So with `<SceneCanvas tune={{ 'pin.drag': { tolerance: 2 } }}>`, the first click still makes a warp at the default 0.5, while plane and cloth honor the same `<kind>.drag` tune for a fresh warp. The layer reads `pin.drag`'s tuned settings for the same reason, which is a dead path for pin.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpActions.ts, packages/path-tools/src/warp/useWarpTool.ts
- size: function
- cause: fresh-warp settings read from the drag's params, but pin warps are made by the click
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
