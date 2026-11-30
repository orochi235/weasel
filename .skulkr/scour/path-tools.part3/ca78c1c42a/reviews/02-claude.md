## Pin warps never take `pin.drag`'s tuned tolerance: every pin warp begins in `pin.addPin`, which reads its own (untuned) params
- where: packages/path-tools/src/warp/useWarpTool.ts:59 (bindingsFor)
- scenario: `<SceneCanvas tune={{ 'pin.drag': { params: { tolerance: 2 } } }}>`, the tuning the warp layer reads (`deps.get('actionParams')?.('pin.drag', given)`) and the one `pin.drag`'s last-operation form shows. A fresh pin warp has no pins, so it has no controls, and `pin.drag` can never begin one. Every pin warp is made by `pin.addPin` (`warpTargets(deps, 'pin', params ?? {}, box)` → `toleranceOf(settings.tolerance, DEFAULT_WARP_TOLERANCE)`). Tunings are keyed by action id, so the tolerance tuned on `pin.drag` never reaches `pin.addPin`. The warp is made at 0.5, and later drags keep the held tolerance. Plane and cloth warps do take the tuned value, because `<kind>.drag` begins them.
- evidence: read (tuning wraps each action's invoker by id: routing `tuning.ts` `wrapInvoker`; `ActionsProvider.paramsOf(id, …)`)
- severity: low
- fix: packages/path-tools/src/warp/useWarpTool.ts, packages/path-tools/src/warp/warpActions.ts
- size: function
- cause: settings read under the wrong action id
- confidence: likely

## A text node whose face load rejects is retried on every move, and each retry starts another load
- where: packages/path-tools/src/shared/outlineSession.ts:59 (convertOne)
- scenario: text in a face whose `outline.load()` rejects (a broken font file). `applyCreateOutlines` keeps returning `failed` with `error.pending`. The node goes into `loading`, and `.finally` takes it out again when the load rejects. The node is never removed from `waiting`, so `waiting()` stays true. Each warp move then calls `retarget` → `convert()`, which runs the conversion again and starts another `load()` for the whole gesture. No notice is ever raised. It should be dropped and reported like any other failed conversion once its load has failed.
- evidence: read
- severity: low
- size: function
- cause: rejected load treated like still-loading
- confidence: likely

## `commit` leaves the journal open when the gesture's own apply throws
- where: packages/path-tools/src/shared/outlineSession.ts:84 (commit)
- scenario: text was converted mid-gesture, which opened a journal, and then the gesture's `apply` (e.g. `commitTargets` → `commitOps`) throws. `journal.commit`/`cancel` is never reached and `journal` is not cleared. The history stays inside an open journal, so the conversions are neither landed nor put back. It should be cancelled in a `finally`, or caught.
- evidence: read
- severity: low
- size: line
- cause: no try/finally around apply
- confidence: likely

## Knife: a Shift-drag with no points placed does nothing
- where: packages/path-tools/src/slice/useSliceTool.ts:36 (SLICE_BINDINGS)
- scenario: Knife active, no click-by-click points, Shift held, drag across a path. The only binding that matches a Shift-drag is `slice.dragPoint` (`shift: 'optional'`). It declines because nothing is pending (`enabled: pending`) and yields. `slice.drag` (`{ kind: 'drag' }`) and `slice.freehand` (`alt: true`) give no `shift` mods, so they match only without Shift. Nothing cuts. Every click binding of the tool accepts Shift, so a Shift-drag reads as a cut and silently isn't one.
- evidence: read (a spec with no `mods` matches only unmodified input, per CLAUDE.md taxonomy note)
- severity: low
- size: line
- cause: missing `shift: 'optional'` on the cutting drags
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
