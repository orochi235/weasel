## Alt-drag clone copies page structure: the operands are never filtered through `withoutPageStructure`
- where: packages/editing/src/actions/clone/action.ts:191 (cloneAction.start)
- scenario: the selection holds a page (or the page run) beside content, for example from the layers panel, and the user Alt-drags it. `ids = selection.get()` goes straight into `translateTargets`, `rootsAmong` and `copyOps`, so the page and its whole subtree are copied as ordinary nodes. Every other whole-node transform in the area (align, distribute, flip, rotate, transformAgain, delete) strips page structure first, and delete's comment says pages are only removed through the page API, so a copied page node is outside what the page API tracks.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: missing withoutPageStructure filter
- confidence: likely

## Make Boolean Group takes page structure as an operand
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:29 (booleanGroupOps), :102 (enabled)
- scenario: the selection holds a page and a shape on the same layer. `rootsAmong(scene, ids)` keeps the page, so `nodes` has two entries and the action is enabled. The batch then reparents the page under a new boolean group. `requiresContent(2)` counts content, but the operand list itself is never filtered with `withoutPageStructure`, unlike flip, rotate, align and delete.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: missing withoutPageStructure filter
- confidence: likely

## A clone behavior that answers `[]` counts as committed and wipes the Transform Again record
- where: packages/editing/src/actions/clone/action.ts:157 (commitClone), :265 (onEnd)
- scenario: a clone behavior's `onEnd` claims the drag with an empty op list, meaning nothing happens. `commitClone` returns `{ committed: true, repeat: null }`, so `onEnd` calls `forgetTransform(scene)` and `runBehaviorSettled(..., true)`. Nothing reached the document, yet the last repeatable transform is erased (the next Cmd+D becomes a plain duplicate), and the behaviors are told the run committed. The rotate commit path answers "nothing applied" as `committed: false`.
- evidence: read
- severity: low
- size: line
- cause: empty answer reported as committed
- confidence: sure

## A Shift-click lasso gets two different answers: behavior path "committed", default path "not committed"
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:63 (selectFromLasso.onEnd); packages/editing/src/actions/lassoSelect/action.ts:199 (endLasso)
- scenario: with Shift held at press and a lasso of fewer than three vertices, the default commit leaves the selection alone and returns `committed = !shiftHeld = false`. With `selectFromLasso` installed, the same gesture returns `[setSelection(from → from)]`, a no-op op that `endLasso` applies and reports as committed (`r !== null`), so `runBehaviorSettled` is told `true`. The same input gets two answers depending on whether the default behavior is spelled out.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/action.ts
- size: line
- cause: decision answered two ways
- confidence: sure

## `selectFromLasso` aborts the whole lasso when the adapter has no `getSelection`, instead of deferring
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso.onEnd)
- scenario: a behavior list `[selectFromLasso(), custom]` over an adapter without `getSelection`. `onEnd` returns `null`, which `reduceBehaviorEnd` (first non-undefined wins) treats as abort, so `custom` never runs and the lasso does nothing. The same function returns `undefined` ("leaves a real lasso to the next behavior") when the adapter lacks hit tests. A behavior that cannot act should step aside, not veto.
- evidence: read
- severity: low
- size: line
- cause: null instead of undefined
- confidence: likely

## Clone records its Transform Again offset in the edited plane, but a repeated duplicate applies it in world
- where: packages/editing/src/actions/clone/action.ts:136 (placedOffset), :264 (onEnd recordTransform)
- scenario: Alt-drag a node on a layer whose `planeOf(view, layer)` is not identity (a parallax or scaled layer). `originPoses` are carried through `invertPlane`, so `currentDelta` is a delta in the edited plane. It is recorded as `{ kind: 'duplicate', dx, dy }`, and Transform Again replays it through `duplicateSelection(deps, dx, dy)` as a plain world offset. The repeated copy lands at a different step than the dragged one, so the step-and-repeat drifts.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: function
- cause: plane-space delta recorded as world offset
- confidence: likely

## Cut copies page structure that it then does not delete
- where: packages/editing/src/actions/clipboard/action.ts:58 (clipboardCutAction.run)
- scenario: the selection holds a page plus content and the user presses Cmd+X. `deps.clipboard.copy()` snapshots the full operands, and `commitDeleteToScene` removes only the content (`buildDeleteOps` drops page structure). Paste then brings back a page node that was never cut. Cut should copy what it deletes.
- evidence: read
- severity: low
- size: line
- cause: copy and delete read different id sets
- confidence: likely

## Files read
packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 7 findings, files read: 35 -->
