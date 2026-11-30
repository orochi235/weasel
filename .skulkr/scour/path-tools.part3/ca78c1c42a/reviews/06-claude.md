## Text converted mid-gesture never reaches `operands`, so a warp or pin begun on text does nothing when operands is not the selection
- where: packages/path-tools/src/shared/outlineSession.ts:55 (convertOne)
- scenario: a host supplies `operands` as a fixed list (OperandsDep allows this: "a fixed list holds them in its place") holding a text node, and the user drags a fresh plane-warp corner over it. `beginOnText` converts the text with `applyCreateOutlines`, which updates only the adapter's selection; `operands` still names the deleted text id. `grabControl` then reads `warpTargets` → `selectedWarpPaths(deps)` → operands, finds no paths, `session.waiting()` is false, so `warp` is null, the session is canceled and the drag does nothing. `pin.addPin` fails the same way. The conversion's result ids should be handed back to operands (as `handBackOperands` does for shape builder) so the gesture acts on the new paths.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts, packages/path-tools/src/shared/handBackOperands.ts
- size: line
- cause: replacing edit not handed back to operands
- confidence: likely

## A face whose outline load rejects throws an unhandled rejection and keeps its text "waiting" forever
- where: packages/path-tools/src/shared/outlineSession.ts:61 (convertOne)
- scenario: a text node's font face fails to load (network error, corrupt file). `void outline.load().finally(...)` — `finally` passes the rejection on, and nothing catches it, so each attempt logs an unhandled promise rejection. The id is never removed from `waiting`, so `waiting()` stays true and the warp drag's `retarget` calls `convert()` again on every move, retrying the load and raising another unhandled rejection each time. The text is never reported through `notices`. A rejected load should drop the id and warn, like a non-pending failure does.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: line
- cause: rejection not caught; failed id not dropped
- confidence: likely

## A function-valued `radiusPx` rebuilds the stroke-click tool on every render
- where: packages/path-tools/src/shared/strokeClickTool.ts:66 (useStrokeClickTool)
- scenario: `useSnipTool({ radiusPx: () => prefs.reach })` (or `useReachTool`), which the option's own doc invites ("Read on every click"). The inline arrow is a new identity each render and sits in the `useMemo` deps, so every render of the host returns a new `Tool` with new bindings; the canvas re-registers the tool and its bindings each time. The function should be read through `useLatest` so the tool stays stable.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/strokeClickTool.ts
- size: function
- cause: unstable callback in memo deps
- confidence: likely

## Warp controls are drawn for the selection but the warp actions act on `operands`
- where: packages/path-tools/src/warp/warpHandles.ts:66 (groupsOf)
- scenario: the handle layer finds its paths with `warpLeavesOf(scene, state.selection, …)`, while `grabControl`, `addPin` and `removePin` read `deps.operands` (`selectedWarpLeaves` / `selectedWarpPaths`). Where a host's operands differ from the selection, the corners are shown around one set and a drag warps another, or nothing: a press's `warpId` comes from `splitByWarp` over the selection, and a parted copy's id (`${id}~${node.id}`) depends on which node came first, so it need not match what `splitByWarp` over operands names, and `grabControl` returns null. Even with operands equal to the selection, a different order between `state.selection` and `operands.get()` gives the parted ids to different nodes. Both places should read the same list.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/warpHandles.ts, packages/path-tools/src/warp/warpTargets.ts
- size: function
- cause: two sources for the warp's targets
- confidence: likely

## The warp tools report hook names that do not exist
- where: packages/path-tools/src/warp/useWarpTool.ts:136 (useWarpTool)
- scenario: `hookName: use${Kind}Tool` gives `usePlaneTool`, `useClothTool` and `usePinTool`, but the exported hooks are `usePlaneWarpTool`, `useClothWarpTool` and `usePinWarpTool`. Tool introspection (`Tool.def.hookName`, devtools) points a reader at hooks that are not there.
- evidence: read
- severity: low
- fix: packages/path-tools/src/warp/useWarpTool.ts
- size: line
- cause: hook name derived from kind
- confidence: sure

## Snip's preview of the piece goes stale while a modifier is held
- where: packages/path-tools/src/snip/useSnipTool.ts:51 (useSnipTool)
- scenario: the hover bindings `{ kind: 'hover' }` name no `mods`, so they match only unmodified input. Hover over a stroke so its piece is drawn, then hold Shift (or Alt/Mod) and move away: no hover binding fires, so the preview of the old piece stays on screen far from the pointer, even though a click there would not snip it. The hover bindings should take any modifiers, or a modified hover should clear the preview.
- evidence: read
- severity: low
- fix: packages/path-tools/src/snip/useSnipTool.ts
- size: line
- cause: hover spec without mods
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

<!-- done: 6 findings, files read: 37 -->
