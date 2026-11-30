## Snip's hover preview rebuilds every other stroke's outline once per candidate path, on every pointer move
- where: packages/path-tools/src/snip/snip.ts:28 (planSnip)
- scenario: Snip tool up over a scene of a few hundred paths, pointer moving over empty canvas. `planSnip` walks every path from the top and, for each, calls `strokesBesides(deps, target.id)`, which runs `nodeOutline` on every drawn mark in render order, before `snipPathAt` can reject the path as out of reach. A miss therefore costs n² outline builds per hover event (500 paths → ~250k), run through the `snip.preview` hover binding on every move, and again by `enabled` with no point. It should first find the strokes within `press.radius` of the press (cheap distance test or pick index) and build the "besides" outlines once, filtering out the target, only for those.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/snip/snip.ts, packages/path-tools/src/shared/scenePaths.ts
- size: function
- cause: per-candidate recomputation of all outlines before the reach test
- confidence: likely

## A failed face load becomes an unhandled promise rejection, and the text is retried on every later move
- where: packages/path-tools/src/shared/outlineSession.ts:65 (convertOne)
- scenario: a warp or path gesture begins on text whose font face is still pending, and `outline.load()` rejects (bad font bytes, network failure). `void (…).finally(() => loading.delete(id))` re-throws the rejection from the `finally` promise, so nothing handles it and the window gets an `unhandledrejection`. The id also stays in `waiting`, so the next `convert()` (every drag move via `retarget`) gets `pending` again and starts another `load()`, which fails again, and so on for the rest of the gesture. It should catch the rejection, drop the id from `waiting`, and report it through `warnOutlines` as for other failures.
- evidence: read
- severity: medium
- size: line
- cause: `.finally` without `.catch` on a fire-and-forget promise
- confidence: likely

## Add Pin on text whose face is still loading silently does nothing to the text
- where: packages/path-tools/src/warp/warpActions.ts:241 (createAddPinAction run)
- scenario: select a text node whose face hasn't been parsed yet and click it with the Pin Warp tool. `beginOnText` calls `session.convert()` once. The text comes back pending and stays unconverted, and an immediate action never calls `convert` again. `warpTargets` finds no paths, `next.size === 0`, and the session is canceled. The click does nothing and reports nothing. With paths selected as well, the pin goes on the paths only, but the fresh warp's box was laid over the text too. It should either wait for the load or warn through `notices` as `convertOne` does for other failures.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: function
- cause: pending conversion only retried by later convert calls, which an immediate action never makes
- confidence: likely

## Warp tools report hook names that don't exist (`usePlaneTool`, `useClothTool`, `usePinTool`)
- where: packages/path-tools/src/warp/useWarpTool.ts:145 (useWarpTool)
- scenario: `hookName` is built as `` `use${Kind}Tool` `` from the kind, so tool introspection (`Tool.def.hookName`, `toolGaps`, devtools) names `usePlaneTool` / `useClothTool` / `usePinTool`. The exported hooks are `usePlaneWarpTool`, `useClothWarpTool` and `usePinWarpTool`. A reader following the name finds nothing.
- evidence: read
- severity: low
- size: line
- cause: hook name derived from kind instead of the real export
- confidence: sure

## An extra binding's own `params` are replaced wholesale when `radiusPx` is set
- where: packages/path-tools/src/shared/strokeClickTool.ts:62 (useStrokeClickTool)
- scenario: a stroke-click tool passes `extras.bindings` where one binding carries `opts.params` (for example a mode flag), and the consumer passes `radiusPx`. `opts: { ...bindingOptionsOf(b), ...params }` puts the `{ params: () => ({ radiusPx }) }` thunk over the binding's own `params`, so the action never sees the binding's params. Without `radiusPx` they survive, so the same binding behaves differently depending on an unrelated option. It should merge the two (resolve both, spread the binding's under `radiusPx`).
- evidence: read
- severity: low
- size: line
- cause: object spread overwrites the `params` key instead of merging
- confidence: sure

## Shape Builder drag drops the faces between the last move and the release point
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:141 (drag onEnd)
- scenario: a quick drag whose pointerup lands past the last pointermove (fast flick, or a release reported at a new position). `onEnd` ignores its context and commits `picked` as of the last `onMove`, so a face the pointer was released over (shown nowhere in the trail) is not taken. `slice`'s `onEnd` reads `endCtx.drag.current` for this reason. `onEnd` should run `facesAlong(plan, [last, endPoint], step)` before committing.
- evidence: read
- severity: low
- size: line
- cause: end context's point not sampled
- confidence: likely

## Warp controls are drawn for `state.selection` while the warp actions edit `deps.operands`
- where: packages/path-tools/src/warp/warpHandles.ts:73 (groupsOf)
- scenario: a host whose `operands` dep differs from the chrome selection (operands are a dep exactly so they can). The handle layer computes groups and the fresh box from `state.selection`. `grabControl`, `warpTargets` and `addPin` read `deps.operands` via `selectedWarpLeaves` / `selectedWarpPaths`. A press on a shown control then finds no target with that warp id, or a fresh box over a different set, and the control index can land on another warp's control. The same question ("what does the warp work on") is answered two ways. The layer should read the same `operands` dep (it already reads deps through `ContributionDepReader`).
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/useWarpTool.ts
- size: function
- cause: layer and actions read different sources for the warp's subjects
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

<!-- done: 7 findings, files read: 37 -->
