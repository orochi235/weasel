## Reorder acts on pages and the page run in the selection
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :55 (reorderPlan), :86 (reorderEnabled)
- scenario: a selection api that holds a page (or the page run) beside shapes, which `withoutPageStructure`'s doc says a caller's selection may do → Cmd+] / Cmd+[ builds `ops.reorder` over the raw `selection.get()`, so the page itself is restacked among the roots by a scene op, and `enabled` answers true for a page-only selection. Every other scene action in this area (align, distribute, flip, rotate, delete, swap, transformAgain) strips page structure first; pages should move only through the page API.
- evidence: read
- severity: medium
- size: line
- cause: missing withoutPageStructure / operandContent
- confidence: likely

## Alt-drag clone copies a selected page as a plain inserted node
- where: packages/editing/src/actions/clone/action.ts:183 (cloneAction.start)
- scenario: selection holds a page plus content (or only a page) and the user Alt-drags a selected body → `ids = selection.get()` goes unfiltered into `translateTargets`, `rootsAmong` and `copyOps` (`copiedRoots` does not filter either), so the commit inserts a copy of the page node with its whole subtree via `ops.insert`, bypassing the page API, and selects it. Duplicate, delete and the transforms all drop page structure first.
- evidence: read
- severity: medium
- size: line
- cause: missing withoutPageStructure
- confidence: likely

## Make Boolean Group takes page structure as an operand
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:118 (makeBooleanGroupAction run/enabled), :26 (booleanGroupOps)
- scenario: selection = a page plus two shapes outside it on the page's layer → `requiresContent(2)` passes on the two shapes, but `booleanGroupOps(scene, operands.get())` and the `rootsAmong` check use the raw operands, so the page becomes an operand and is reparented under the new boolean group (or, with shapes on the page, `rootsAmong` collapses to the page and the action reports SelectionRequired though two content nodes are selected). Should use `operandContent(deps)`.
- evidence: read
- severity: low
- size: line
- cause: raw operands instead of operandContent
- confidence: likely

## selectFromLasso aborts the whole lasso when the adapter has no getSelection
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:60 (selectFromLasso.onEnd)
- scenario: a host adapter lacking `getSelection` → `onEnd` returns `null`, which `reduceBehaviorEnd` treats as abort, so later behaviors and the default commit never run; the doc says an adapter it cannot serve "leaves a real lasso to the next behavior", which is what `undefined` (returned for the no-hit-test case) does.
- evidence: read
- severity: low
- size: line
- cause: null vs undefined in behavior answer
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

<!-- done: 4 findings, files read: 35 -->
